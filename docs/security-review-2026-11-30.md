# GNMI site security review — 30 November 2026

Scope: mobiliteitsakkoord.nl and www, Vercel project prj_6xFAb64wljbJxxjtLZRzWAQtv3cF.
Baseline: SEO_en_security_voorstel_Arwen_2026-10-14.pdf, security sections 7–9.

Implemented:
- Provider wordmark in all seven public page footers; local CSS, no tracking script.
- Strict same-origin script policy, no inline script or eval permission.
- Clickjacking protection, MIME sniffing protection, referrer and permissions policies.
- Existing HSTS retained without adding includeSubDomains/preload blindly.
- Local PDF/DOCX reading and blob downloads supported by CSP; no upload endpoint.
- DOCX inflation bounded by actual streamed bytes, independent of forged ZIP metadata.
- DTD/entity declarations rejected; malformed Word XML rejected.
- PDF text volume checked per page; PDF worker destroyed on failure and success.
- Maintenance scripts and review notes excluded from Vercel static output.

Validation before preview: 14 automated checks passed, including malicious ZIP
size declarations and PDF generation for all 85 municipalities plus an upload.
Preview and production headers and browser workflows are verified separately.

Platform controls are distinct from application headers. The connected Vercel
API did not provide firewall configuration access (404). The browser initially
had the Silverpower account, without access to this project. No managed bot
rule or attack mode has been claimed active on the basis of those responses.
DNS changes require a current zone read and successful provider access.

Existing platform DDoS mitigation is documented by Vercel; it is not a promise
that every attack or account takeover is prevented. Account MFA, session
review and registrar recovery are separate account controls, not assessed here.

Sources: https://vercel.com/docs/vercel-firewall/vercel-waf/managed-rulesets
https://vercel.com/docs/domains/troubleshooting
https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html
