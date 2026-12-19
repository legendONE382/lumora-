function assertPublicHttpUrl(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Please enter a valid URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs are supported");
  }
  const host = parsed.hostname.toLowerCase();
  const isPrivate =
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "0.0.0.0" ||
    host === "[::1]" ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  if (isPrivate) throw new Error("This URL points to a private address and cannot be fetched");
  return parsed;
}

export async function extractUrlContent(url: string): Promise<{
  title: string;
  description: string;
  content: string;
}> {
  const parsed = assertPublicHttpUrl(url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  let response: Response;
  try {
    response = await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Timed out while fetching the URL");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(`Failed to fetch URL: ${response.status} ${response.statusText}`.trim());
  }
  if (response.url) assertPublicHttpUrl(response.url);

  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > 5_000_000) {
    throw new Error("That page is too large to analyze. Try a shorter page or paste the text directly.");
  }

  const html = await response.text();

  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : "";

  const descriptionMatch = html.match(
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
  );
  const description = descriptionMatch ? descriptionMatch[1].trim() : "";

  const cleanedHtml = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const content = cleanedHtml.slice(0, 5000);

  return { title, description, content };
}

export async function extractTextContent(text: string): Promise<{
  title: string;
  description: string;
  content: string;
}> {
  const lines = text.split("\n").filter((line) => line.trim().length > 0);
  const title = (lines[0]?.trim() || "Untitled").slice(0, 120);
  const description = lines.slice(1, 3).join(" ").trim().slice(0, 500);
  const content = text.slice(0, 5000);

  return { title, description, content };
}
