$logPath = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\.system_generated\logs\overview.txt"
$scratchDir = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\scratch"
$text = Get-Content $logPath -Raw
$lines = $text -split "`r`n"
if ($lines.Count -lt 2) { $lines = $text -split "`n" }

$line281 = $lines[281]
$json = $line281 | ConvertFrom-Json
$args = $json.tool_calls[0].args
$args.TargetContent | Set-Content (Join-Path $scratchDir "790_target_v2.tsx")
$args.ReplacementContent | Set-Content (Join-Path $scratchDir "790_replacement_v2.tsx")
