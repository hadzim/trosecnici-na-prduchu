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

Pro adresu `hadzim.net/prduch/` nahraj obsah `dist` do samostatné složky `prduch` v kořeni stávajícího webu. Pro samostatnou subdoménu ho nahraj do jejího webového kořene. K nahrání použij správce souborů poskytovatele nebo SFTP/SSH, pokud je hosting nabízí.

```sh
npm ci
npm run build
```

Při automatizaci může GitHub Actions po sestavení nahrát `dist` přímo na hosting. K nastavení potřebuje adresu serveru, protokol, cílovou složku a účet s přístupem do ní. Přihlašovací údaje patří do GitHub Actions Secrets.
