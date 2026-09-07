$logPath = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\.system_generated\logs\overview.txt"
$scratchDir = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\scratch"
if (-not (Test-Path $scratchDir)) { mkdir $scratchDir }

$longestLine = Get-Content $logPath | Sort-Object { $_.Length } -Descending | Select-Object -First 1
$longestLine | Set-Content (Join-Path $scratchDir "longest_line.json")

$json = $longestLine | ConvertFrom-Json
if ($json.type -eq "TOOL_RESPONSE" -and $json.content) {
    $json.content | Set-Content (Join-Path $scratchDir "recovered_app.tsx")
} elseif ($json.tool_calls) {
    # If it's a tool call, maybe it's the ReplacementContent
    $json.tool_calls[0].args.ReplacementContent | Set-Content (Join-Path $scratchDir "recovered_app.tsx")
}
