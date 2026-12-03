/**
 * Server-side page fetcher with SSRF protection.
 * The deployed app fetches user-supplied URLs, so we must never let it reach
 * private/internal network addresses (cloud metadata, localhost, LAN).
 */
import { lookup } from "node:dns/promises";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { Agent, fetch as undiciFetch, type Response as UndiciResponse } from "undici";

export class FetchPageError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export interface FetchedPage {
  url: string; // final URL after redirects
  status: number;
  html: string;
  redirects: string[];
  contentType: string;
  elapsedMs: number;
  headers: Record<string, string>;
}

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 15_000;
const USER_AGENT = "SEOGEOStudioBot/0.2 (+internal SEO/GEO audit tool)";

/**
 * Address ranges the fetcher must never reach. Matched on the parsed address (net.BlockList), not on
 * text, so every spelling of an address is covered: "::ffff:7f00:1" is 127.0.0.1, for example.
 * IPv6 ranges that embed or tunnel to IPv4 (mapped, compatible, NAT64, 6to4, Teredo) are blocked whole.
 */
// Two lists: Node's BlockList checks IPv4 addresses against IPv6 rules too (as ::ffff:a.b.c.d), so the
// IPv4-mapped rule below would otherwise block every IPv4 address.
const BLOCKED_V4 = new BlockList();
const BLOCKED_V6 = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) BLOCKED_V4.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [
  ["::", 96],            // unspecified, loopback (::1) and IPv4-compatible (::a.b.c.d)
  ["::ffff:0:0", 96],    // IPv4-mapped
  ["64:ff9b::", 96],     // NAT64
  ["64:ff9b:1::", 48],   // local-use NAT64
  ["100::", 64],         // discard-only
  ["2001::", 32],        // Teredo
  ["2001:db8::", 32],    // documentation
  ["2002::", 16],        // 6to4
  ["fc00::", 7],         // unique local
  ["fe80::", 10],        // link-local
  ["fec0::", 10],        // old site-local
  ["ff00::", 8],         // multicast
] as const) BLOCKED_V6.addSubnet(net, prefix, "ipv6");

export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 0) return true;
  return v === 4 ? BLOCKED_V4.check(ip, "ipv4") : BLOCKED_V6.check(ip, "ipv6");
}

/**
 * DNS lookup for the HTTP connection itself. Checking a hostname before fetching isn't enough: a
 * hostile DNS server can answer with a public address for the check and a private one for the
 * connection (DNS rebinding). Validating inside the connection's own lookup closes that gap, for
 * the first request and every redirect.
 */
export function makeSafeLookup(resolve: typeof dnsLookup = dnsLookup): LookupFunction {
  return (hostname, options, callback) => {
    resolve(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err, "", 0);
      const list = addresses as unknown as LookupAddress[];
      if (!list.length || list.some((a) => isPrivateAddress(a.address))) {
        const e = Object.assign(new Error(`${hostname} resolves to a private network address.`), { code: "EPRIVATE" });
        return callback(e, "", 0);
      }
      if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
      callback(null, list[0].address, list[0].family);
    });
  };
}

/** Connections made by fetchPage resolve hostnames through makeSafeLookup(). */
const safeAgent = new Agent({ connect: { lookup: makeSafeLookup() } });

export function normalizeInputUrl(input: string): URL {
  const s = input.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    throw new FetchPageError("That doesn't look like a valid URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new FetchPageError("Only http and https URLs are supported.");
  }
  if (url.username || url.password) throw new FetchPageError("URLs with credentials are not allowed.");
  return url;
}

async function assertPublicHost(url: URL): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new FetchPageError("Internal hosts are not allowed.");
  }
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => {
    throw new FetchPageError(`Could not resolve ${host}.`);
  });
  if (addrs.length === 0 || addrs.some((a) => isPrivateAddress(a.address))) {
    throw new FetchPageError("That host resolves to a private network address.");
  }
}

export interface FetchOptions {
  /** Content types to accept (default: HTML/XML). */
  accept?: RegExp;
  /** Max body size in bytes (default 5 MB). */
  maxBytes?: number;
}

export async function fetchPage(input: string, opts: FetchOptions = {}): Promise<FetchedPage> {
  const accept = opts.accept ?? /html|xml/i;
  const maxBytes = opts.maxBytes ?? MAX_BYTES;
  let url = normalizeInputUrl(input);
  const redirects: string[] = [];
  const started = Date.now();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(url);
    let res: UndiciResponse;
    try {
      res = await undiciFetch(url, {
        dispatcher: safeAgent,
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5" },
      });
    } catch (e) {
      const cause = (e as { cause?: { code?: string } }).cause;
      if (cause?.code === "EPRIVATE") throw new FetchPageError("That host resolves to a private network address.");
      const msg = e instanceof Error && e.name === "TimeoutError" ? "The page took too long to respond." : "Couldn't connect to that site.";
      throw new FetchPageError(msg, 502);
    }

    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      redirects.push(`${res.status} ${url.href}`);
      url = new URL(res.headers.get("location")!, url);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new FetchPageError("Redirected to an unsupported protocol.");
      continue;
    }

    const contentType = res.headers.get("content-type") ?? "";
    if (contentType && !accept.test(contentType)) {
      await res.body?.cancel();
      throw new FetchPageError(`Expected an HTML page but got "${contentType}".`, 415);
    }
    const html = await readCapped(res, maxBytes);
    return {
      url: url.href,
      status: res.status,
      html,
      redirects,
      contentType,
      elapsedMs: Date.now() - started,
      headers: Object.fromEntries(res.headers.entries()),
    };
  }
  throw new FetchPageError("Too many redirects.", 508);
}

async function readCapped(res: UndiciResponse, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new FetchPageError(`Response is larger than ${Math.round(maxBytes / 1024 / 1024)} MB.`, 413);
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}
