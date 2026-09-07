$logPath = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\.system_generated\logs\overview.txt"
$scratchDir = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\scratch"
$line336 = (Get-Content $logPath)[336]
$json = $line336 | ConvertFrom-Json
$content = $json.tool_calls[0].args.ReplacementContent
$content | Set-Content (Join-Path $scratchDir "recovered_modal_step_928.tsx")
