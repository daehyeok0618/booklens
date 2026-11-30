param([ValidateRange(1024, 65535)][int]$Port = 4173)

$ErrorActionPreference = 'Stop'
$siteRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'docs')).Path
$sitePrefix = $siteRoot + [IO.Path]::DirectorySeparatorChar
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $Port)
$mime = @{
    '.html' = 'text/html; charset=utf-8'
    '.css' = 'text/css; charset=utf-8'
    '.js' = 'text/javascript; charset=utf-8'
    '.mjs' = 'text/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.svg' = 'image/svg+xml'
    '.wasm' = 'application/wasm'
    '.ttf' = 'font/ttf'
    '.pdf' = 'application/pdf'
}

function Send-Response($Stream, [string]$Status, [string]$Type, [byte[]]$Body, [bool]$HeadOnly) {
    $header = "HTTP/1.1 $Status`r`nContent-Type: $Type`r`nContent-Length: $($Body.Length)`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
    $bytes = [Text.Encoding]::ASCII.GetBytes($header)
    $Stream.Write($bytes, 0, $bytes.Length)
    if (-not $HeadOnly -and $Body.Length) { $Stream.Write($Body, 0, $Body.Length) }
}

$listener.Start()
Write-Host "Booklens - http://127.0.0.1:$Port/  (Ctrl+C to stop)"
try {
    while ($true) {
        if (-not $listener.Pending()) {
            Start-Sleep -Milliseconds 70
            continue
        }
        $client = $listener.AcceptTcpClient()
        try {
            $client.ReceiveTimeout = 3000
            $client.SendTimeout = 3000
            $stream = $client.GetStream()
            $request = [IO.StreamReader]::new($stream, [Text.Encoding]::ASCII)
            $line = $request.ReadLine()
            if ($line -notmatch '^(GET|HEAD) (/[^ ]*) HTTP/1\.[01]$') { continue }
            $headOnly = $Matches[1] -eq 'HEAD'
            $route = [Uri]::UnescapeDataString(($Matches[2] -split '\?', 2)[0]).TrimStart('/')
            if (-not $route -or $route.EndsWith('/')) { $route += 'index.html' }
            $target = [IO.Path]::GetFullPath((Join-Path $siteRoot $route))
            if (-not $target.StartsWith($sitePrefix, [StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($target)) {
                Send-Response $stream '404 Not Found' 'text/plain' ([Text.Encoding]::UTF8.GetBytes('Not found')) $headOnly
                continue
            }
            $contentType = $mime[[IO.Path]::GetExtension($target)]
            if (-not $contentType) { $contentType = 'application/octet-stream' }
            Send-Response $stream '200 OK' $contentType ([IO.File]::ReadAllBytes($target)) $headOnly
        } catch {
            Write-Verbose $_.Exception.Message
        } finally {
            $client.Dispose()
        }
    }
} finally {
    $listener.Stop()
}
