# Reads and writes .local-runtime/processes.json for Start-Project.ps1 and Stop-Project.ps1.
#
# Windows PowerShell 5.1 returns a JSON array from ConvertFrom-Json as ONE pipeline object, so
# @(Get-Content -Raw | ConvertFrom-Json) is an array holding an array. Saving that back produced nested
# {"value":[...],"Count":n} wrappers, and Stop-Project then failed on every entry. These helpers flatten
# whatever is in the file (including registries already damaged that way) into plain entries.

function ConvertTo-RegistryEntry($node) {
    foreach ($item in @($node)) {
        if ($null -eq $item) { continue }
        if ($item -is [System.Array]) { ConvertTo-RegistryEntry $item; continue }
        $properties = $item.PSObject.Properties
        if ($properties['Id'] -and $properties['Started']) {
            [pscustomobject]@{ Name = [string]$item.Name; Id = [int]$item.Id; Started = [string]$item.Started }
        } elseif ($properties['value']) {
            # Wrapper written by older versions of these scripts.
            ConvertTo-RegistryEntry $item.value
        }
    }
}

function Read-ProcessRegistry([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { return @() }
    $text = Get-Content -LiteralPath $Path -Raw
    if ([string]::IsNullOrWhiteSpace($text)) { return @() }
    # Not piped, so the parsed array stays one value that ConvertTo-RegistryEntry walks.
    return @(ConvertTo-RegistryEntry (ConvertFrom-Json $text))
}

function Write-ProcessRegistry([string]$Path, $Entries) {
    $flat = @(ConvertTo-RegistryEntry $Entries)
    if ($flat.Count -eq 0) { $json = '[]' }
    elseif ($flat.Count -eq 1) { $json = '[' + (ConvertTo-Json -InputObject $flat[0] -Depth 3) + ']' }
    else { $json = ConvertTo-Json -InputObject $flat -Depth 3 }
    Set-Content -LiteralPath $Path -Value $json
}
