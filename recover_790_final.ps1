$logPath = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\.system_generated\logs\overview.txt"
$scratchDir = "C:\Users\Nazirul Farizaha\.gemini\antigravity\brain\3edc3485-70be-4684-a849-9da3bc7d613b\scratch"
$text = Get-Content $logPath -Raw
# Find the line containing step 790. It's a huge line so we search for the pattern.
$match = [regex]::Match($text, '\{"step_index":790,.*?"ReplacementContent":"(.*?)"\}')
if ($match.Success) {
    $content = $match.Groups[1].Value
    # Unescape JSON string
    $content = [System.Web.HttpUtility]::JavaScriptStringEncode($content, $false) # This is for encoding, not decoding.
    # Actually, the log uses standard JSON escaping.
    # Let's just use ConvertFrom-Json on the whole line to be safe.
}

# Better way: split by lines and find the one that starts with {"step_index":790
$lines = $text -split "`r?`n"
foreach ($line in $lines) {
    if ($line.StartsWith('{"step_index":790')) {
        $json = $line | ConvertFrom-Json
        $json.tool_calls[0].args.ReplacementContent | Set-Content (Join-Path $scratchDir "recovered_790.tsx")
        $json.tool_calls[0].args.TargetContent | Set-Content (Join-Path $scratchDir "target_790.tsx")
        break
    }
}
