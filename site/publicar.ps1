# Publica o site biodiverbrasil.com.br no Cloudflare Pages (conta do projeto).
# Uso (da pasta bot): pwsh -File site\publicar.ps1
# Faz o build do Astro (dados reais: só fatos já postados, regra D1) e publica dist/.
# Nunca publica um build de demonstração (SITE_DEMO).
# Token "biodiverbrasil-pages-deploy" (Cloudflare Pages: Editar). Lido do .env local, nunca mostrado:
#   1º bot/.env; se não tiver, fela/jogos-agroecologia/.env (cópia local feita pelo usuário em 08/12/2026).
param([string]$Projeto = 'biodiverbrasil-site')
$ErrorActionPreference = 'Stop'
$site = $PSScriptRoot
$dist = Join-Path $site 'dist'
if ($env:SITE_DEMO) { throw 'SITE_DEMO está ligado: build de demonstração não se publica.' }

Push-Location $site
try {
  if (-not (Test-Path (Join-Path $site 'node_modules'))) { npm ci; if ($LASTEXITCODE -ne 0) { throw 'npm ci falhou' } }
  npm run build  # astro build + versao.json (o workflow compara com ele)
  if ($LASTEXITCODE -ne 0) { throw "Build falhou (código $LASTEXITCODE)" }
} finally { Pop-Location }
if (Select-String -Path (Join-Path $dist 'index.html') -Pattern 'DEMONSTRA' -Quiet) { throw 'O build saiu com a faixa de demonstração; não publico.' }

$candidatos = @((Join-Path $site '..\.env'), (Join-Path $site '..\..\..\jogos-agroecologia\.env'))
foreach ($arq in $candidatos) {
  if ($env:CLOUDFLARE_API_TOKEN -and $env:CLOUDFLARE_ACCOUNT_ID) { break }
  if (Test-Path $arq) {
    foreach ($linha in Get-Content $arq) {
      if ($linha -match '^\s*(CLOUDFLARE_API_TOKEN|CLOUDFLARE_ACCOUNT_ID)\s*=\s*(.+?)\s*$') {
        Set-Item -Path ('Env:' + $Matches[1]) -Value $Matches[2].Trim('"')
      }
    }
  }
}
if (-not $env:CLOUDFLARE_API_TOKEN -or -not $env:CLOUDFLARE_ACCOUNT_ID) { throw 'Faltam CLOUDFLARE_API_TOKEN/CLOUDFLARE_ACCOUNT_ID no .env.' }
# Roda fora da pasta do site: o wrangler 4 cria wrangler.jsonc onde estiver.
Push-Location ([System.IO.Path]::GetTempPath())
try {
  npx --yes wrangler@4.173.1 pages project create $Projeto --production-branch main --force 2>$null  # --force = Pages clássico (nunca Workers)
  npx --yes wrangler@4.173.1 pages deploy $dist --project-name $Projeto --branch main --commit-dirty=true
  if ($LASTEXITCODE -ne 0) { throw "Deploy falhou (código $LASTEXITCODE)" }
  Write-Host "Pronto: https://$Projeto.pages.dev/ (domínio: https://biodiverbrasil.com.br/)" -ForegroundColor Green
} finally {
  Pop-Location
  Remove-Item Env:CLOUDFLARE_API_TOKEN, Env:CLOUDFLARE_ACCOUNT_ID -ErrorAction SilentlyContinue
}
