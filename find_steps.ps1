$logPath = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\.system_generated\logs\overview.txt"
$lines = Get-Content $logPath
$indices = @(674, 790, 843, 928, 1106)
for ($i = 0; $i -lt $lines.Count; $i++) {
    foreach ($idx in $indices) {
        if ($lines[$i].Contains("`"step_index`":$idx")) {
            Write-Output "Line $($i) (Step $idx): $($lines[$i].Substring(0, [Math]::Min(200, $lines[$i].Length)))"
        }
    }
}
