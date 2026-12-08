# Collection and verification

## Portable execution ladder
Use the highest-quality permitted mechanism that the environment supports.

| Need | With Firecrawl | Without Firecrawl |
| --- | --- | --- |
| Find relevant sources | Search and source-specific discovery | Native web search, official indexes and direct links |
| Read the original | Fresh scrape, markdown plus raw HTML when relevant | Browser or ordinary public URL fetch |
| Discover published material | Site map or bounded crawl of relevant public pages | XML sitemaps, site search, official navigation |
| Compare structured records | Read official JSON or API documentation | Browser, public HTTP, local JSON parsing |
| Verify a change | Fresh snapshots and content comparison | Official release histories, commits, archives |
| Preserve evidence | Export selected public material when supported | Save relevant excerpts, URL and retrieval date |

Discover connector arguments from the actual environment, not from this file. Use the secondary account only if available and explicitly authorized; never assume a saved login or profile. Prefer live retrieval for changing claims and record whether a source was cached, redirected or parsed by an intermediary. A scrape's HTTP status is evidence about that retrieval, not necessarily an independently measured origin response. Never invent raw access, headers, screenshots or timestamps.

## Public-source ladder
Move from articles to original announcements, then authoritative records and relevant public technical contracts. Use exact phrases and entity identifiers, site-restricted search, alternative terminology, original language and dates. Search for contrary claims. Follow citations upstream and identify where syndicated reporting starts. Search results and AI summaries are discovery aids, not final evidence.

For technical products, ask which observable public artifacts should change if the claim were true: documented schemas, public release notes, versioned packages, official repository diffs, public product documentation, sitemap entries, or publicly linked assets. Inspect relevant text, structured data and ordinary publicly delivered assets; never probe hidden paths or bypass access restrictions. Treat a public client string as evidence that the string exists, not that a server supports it. Use public docs and links to establish a legitimate source before fetching.

For companies, follow regulatory registers, audited filings, investor releases, public tenders, corporate ownership disclosures, partner announcements, official product pages and published developer material. Different documents may refer to different legal entities or markets.

## Reproducible checks
- For a public documented API or structured resource, record method, exact public URL, retrieval time, response status and relevant non-sensitive fields. Do not send credentials or query personal data. Use a known publicly documented working reference as a control, and a nonexistence control only when appropriate for the documented interface and within ordinary usage. Do not enumerate candidate IDs or private objects.
- A 200 may contain a login screen, soft 404 or fallback page. A 401/403 may occur before existence checking. A 404 can mean missing, concealed or incorrect path. A 429 means stop and respect rate limits. A schema can precede runtime support. Never infer more than the observation supports.
- Compare versioned artifacts by their actual fields, not just timestamps. A new SDK field, stable or beta schema and working model behavior are different evidence states. Record the exact field and version. Check historical versions for prior support.
- For website metadata, separate canonical URL, locale, currency, visible body, structured data and asset date. If the Ghana page renders Nigerian currency, verify using an explicit publicly provided locale selector or alternative official Ghana source; otherwise omit the price.
- A date in a file path is not a publication date. Record document date, publication date, effective date and retrieval date separately.
- Save minimal relevant excerpts or original public artifacts only when useful and permitted. If hashing an artifact, name the algorithm and what exact bytes were hashed; a digest does not prove publisher authenticity.

## Escalation and stopping
Rank next checks by expected ability to change a decision and accessibility. Prefer one discriminating source to ten repetitions. Time-box low-value branches. If primary evidence is inaccessible, seek another published source, narrow the claim, and disclose what remains unknown. Do not route around a denial. Keep scope and cost proportional; avoid indiscriminate crawls, massive downloads or unrequested monitoring.
