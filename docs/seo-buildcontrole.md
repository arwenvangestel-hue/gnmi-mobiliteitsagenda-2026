# Herhaalbare SEO-bouwcontrole

De productiebuild toetst de geregistreerde publieke routes in site-quality.json. Fouten in canonical, titel, omschrijving, noindex, sitemap, robots, JSON-LD-syntaxis of de vastgelegde interne routes laten de build falen. Een groene controle bewijst geen ranking, indexatie of Core Web Vitals.

Vercel voert node scripts/check-quality.mjs uit op de bron-HTML en bouwt daarna public/ met scripts/build-static.mjs. De script- en configuratiebestanden worden niet in de publieke output gekopieerd. Publieke onderzoeksbestanden, stijlen, meetbestanden en bestaande URL-paden blijven behouden. De inhoudelijke onderzoeksbestanden vallen buiten deze wijziging.

Voeg nieuwe bedoelde publieke routes eerst aan het register toe. Houd de primaire origin gelijk aan het beheerregister en de productiehosting. Privépaden blijven buiten de sitemap; een publieke noindex-pagina moet crawlbaar blijven om noindex te kunnen lezen. Pas bestaande trainingsbotkeuzes en toegang niet stilzwijgend aan. Google-credentials horen nooit in dit project of in publieke bestanden.
