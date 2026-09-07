$logPath = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\.system_generated\logs\overview.txt"
$scratchDir = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\scratch"
$line281 = (Get-Content $logPath)[281]
$json = $line281 | ConvertFrom-Json
$args = $json.tool_calls[0].args
$args.TargetContent | Set-Content (Join-Path $scratchDir "790_target.tsx")
$args.ReplacementContent | Set-Content (Join-Path $scratchDir "790_replacement.tsx")
