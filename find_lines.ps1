$logPath = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\.system_generated\logs\overview.txt"
$lines = Get-Content $logPath
for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i].Contains("renderPOStatus")) {
        Write-Output "Line $($i): $($lines[$i].Substring(0, [Math]::Min(200, $lines[$i].Length)))"
    }
}
