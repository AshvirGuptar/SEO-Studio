import { describe, expect, it } from "vitest";
import { isPrivateAddress, normalizeInputUrl } from "./fetch-page";

describe("SSRF guards", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "0.0.0.0", "::1", "fd00::1", "::ffff:127.0.0.1", "100.64.0.1"])(
    "treats %s as private", (ip) => expect(isPrivateAddress(ip)).toBe(true),
  );
  it.each(["8.8.8.8", "93.184.216.34", "2606:4700::1111"])("treats %s as public", (ip) => expect(isPrivateAddress(ip)).toBe(false));

  it("adds https:// to bare domains and rejects other protocols", () => {
    expect(normalizeInputUrl("example.com/x").href).toBe("https://example.com/x");
    expect(() => normalizeInputUrl("file:///etc/passwd")).toThrow();
    expect(() => normalizeInputUrl("https://user:pw@example.com")).toThrow();
  });
});

describe("SSRF: every spelling of a private address is blocked", () => {
  it.each([
    "::ffff:7f00:1",        // 127.0.0.1 written as IPv4-mapped hex (what URL() produces for [::ffff:127.0.0.1])
    "::ffff:127.0.0.1",
    "::ffff:a9fe:a9fe",     // 169.254.169.254 (cloud metadata)
    "::7f00:1",             // IPv4-compatible
    "64:ff9b::a9fe:a9fe",   // NAT64
    "2002:7f00:1::",        // 6to4
    "2001:0:4136:e378::1",  // Teredo
    "fe80::1", "fc00::1", "fd12::1", "ff02::1", "::", "::1",
    "100.64.0.1", "192.0.0.8", "198.18.0.1", "0.1.2.3",
  ])("blocks %s", (ip) => expect(isPrivateAddress(ip)).toBe(true));

  it("blocks bracketed IPv6 literals in URLs before connecting", async () => {
    const { fetchPage } = await import("./fetch-page");
    await expect(fetchPage("http://[::ffff:127.0.0.1]/")).rejects.toThrow(/private network/);
    await expect(fetchPage("http://[::ffff:a9fe:a9fe]/latest/meta-data")).rejects.toThrow(/private network/);
  });
});

describe("SSRF: DNS rebinding is checked at connection time", () => {
  it("the connection's lookup refuses private answers and passes public ones", async () => {
    const { makeSafeLookup } = await import("./fetch-page");
    const fake = (address: string, family = 4) =>
      ((_h: string, _o: unknown, cb: (e: null, a: { address: string; family: number }[]) => void) => cb(null, [{ address, family }])) as never;
    const run = (address: string, family?: number) => new Promise<{ err: { code?: string } | null; address: unknown }>((res) =>
      makeSafeLookup(fake(address, family))("example.test", { all: true }, ((err: { code?: string } | null, a: unknown) => res({ err, address: a })) as never));
    expect((await run("127.0.0.1")).err?.code).toBe("EPRIVATE");
    expect((await run("::ffff:7f00:1", 6)).err?.code).toBe("EPRIVATE");
    expect((await run("93.184.216.34")).err).toBeNull();
  });

  it("a hostname that resolves to localhost can't be fetched, even past the pre-check", async () => {
    const { createServer } = await import("node:http");
    const { Agent, fetch } = await import("undici");
    const { makeSafeLookup } = await import("./fetch-page");
    const server = createServer((_q, r) => r.end("secret")).listen(0);
    const port = (server.address() as { port: number }).port;
    // A rebinding DNS server: "rebind.test" points at the local machine.
    const rebind = ((_h: string, _o: unknown, cb: (e: null, a: { address: string; family: number }[]) => void) => cb(null, [{ address: "127.0.0.1", family: 4 }])) as never;
    const agent = new Agent({ connect: { lookup: makeSafeLookup(rebind) } });
    await expect(fetch(`http://rebind.test:${port}/`, { dispatcher: agent })).rejects.toMatchObject({ cause: { code: "EPRIVATE" } });
    server.close();
  });
});
