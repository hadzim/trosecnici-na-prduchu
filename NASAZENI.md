# Nasazení hry

Hra se sestaví do složky `dist`. Na webu běží jako statické HTML, CSS a JavaScript. Node.js je potřeba při sestavení.

## GitHub Pages

1. V [nastavení Pages](https://github.com/hadzim/trosecnici-na-prduchu/settings/pages) vyber v části **Build and deployment → Source** možnost **GitHub Actions**.
2. Na kartě [Actions](https://github.com/hadzim/trosecnici-na-prduchu/actions/workflows/pages.yml) otevři **Publish game to GitHub Pages**, klikni na **Run workflow** a vyber větev `main`.
3. Workflow ověří pravidla, sestaví hru a v kroku **Deploy to GitHub Pages** vypíše výslednou adresu. Standardní adresa projektu je `https://hadzim.github.io/trosecnici-na-prduchu/`.

Zveřejnění se spouští ručně. Dostupnost Pages pro soukromé repozitáře závisí na tarifu. [Dokumentace GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

## Vlastní adresa přes GitHub Pages

Jako adresu hry lze použít například `prduch.hadzim.net`. V administraci DNS ověř vlastnictví domény podle pokynů GitHubu, přidej adresu do nastavení **Pages → Custom domain** a nastav `CNAME` pro `prduch` na `hadzim.github.io`. Po vystavení certifikátu zapni **Enforce HTTPS**.

[Ověření domény](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages) · [Nastavení vlastní domény](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

## Stávající webhosting

Pro adresu `hadzim.net/prduch/` nahraj obsah `dist` do samostatné složky `prduch` v kořeni stávajícího webu. Pro samostatnou subdoménu ho nahraj do jejího webového kořene. Na VEDOS můžeš použít správce souborů nebo klienta s podporou FTPS.

```sh
npm ci
npm run build
```

## Ruční nasazení z GitHub Actions na VEDOS

1. Přes správce souborů nebo hlavní FTP účet vytvoř složku `prduch` ve webovém kořeni domény `hadzim.net`. U hlavní domény Webhostingu VEDOS je to obvykle `www/prduch`. Pokud má doména svůj adresář pod `www/domains`, použij její skutečný kořen. [Adresářová struktura VEDOS](https://kb.vedos.cz/webhosting-soubory/)
2. V administraci VEDOS vytvoř dodatečný FTP účet a nastav jeho výchozí adresář přímo na tuto složku. Workflow nahrává soubory do výchozího adresáře přihlášeného uživatele. [FTP účty VEDOS](https://kb.vedos.cz/webhosting/ftp-ucty/)
3. V [nastavení GitHub Actions Secrets](https://github.com/hadzim/trosecnici-na-prduchu/settings/secrets/actions) přidej tři **repository secrets**.

   | Secret | Hodnota |
   | --- | --- |
   | `VEDOS_FTP_HOST` | Název FTP serveru z administrace VEDOS. Zadej jen název bez protokolu a portu. |
   | `VEDOS_FTP_USER` | Uživatelské jméno dodatečného účtu pro složku `prduch`. |
   | `VEDOS_FTP_PASSWORD` | Heslo tohoto FTP účtu. |

4. V [Actions](https://github.com/hadzim/trosecnici-na-prduchu/actions/workflows/vedos.yml) otevři **Publish game to VEDOS** a spusť **Run workflow** z větve `main`. Po úspěšném běhu otevři `https://hadzim.net/prduch/`. HTTPS pro web spravuje hosting VEDOS.

Workflow spustí testy, sestaví hru a nahraje soubory z `dist` přes šifrované FTP (explicitní TLS, port 21). HTML nahraje až po ostatních souborech. Starší soubory ponechá kvůli otevřeným stránkám a mezipaměti prohlížečů. [Připojení k FTP VEDOS](https://kb.vedos.cz/ftp-prihlaseni/)
