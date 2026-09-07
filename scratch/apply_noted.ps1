$path = "c:\Users\Nazirul Farizaha\OneDrive\Documents\Project Digitalize\deliveryversion2\pmpo\src\App.tsx"
$content = Get-Content $path -Raw

# 1. Interface
$content = $content.Replace("      isOverdue: boolean`r`n    }>()", "      isOverdue: boolean`r`n      noted: string`r`n    }>()")

# 2. Initialization
$content = $content.Replace("          isCompleted: true,`r`n          isOverdue: false", "          isCompleted: true,`r`n          isOverdue: false,`r`n          noted: (item.POHeader_CommentText || '') as string")

# 3. Extraction
$content = $content.Replace("      if (!group.lines.has(poLine)) {", "      if (!group.noted && item.POHeader_CommentText) {`r`n        group.noted = item.POHeader_CommentText as string`r`n      }`r`n`r`n      if (!group.lines.has(poLine)) {")

Set-Content $path $content -NoNewline
