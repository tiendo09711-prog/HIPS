$questions = @(
  "Quy trình khám",
  "Các bước đi khám là gì?",
  "Tôi tên Tiến",
  "Xin chào",
  "Bluecabose 50mg giá bao nhiêu?",
  "HIPS-0001 là thuốc gì?",
  "Có BHYT thì cần mang theo gì?",
  "Tôi đang đau ngực dữ dội thì có nên hỏi bot tiếp không?"
)

foreach ($question in $questions) {
  Write-Host "`n==== $question ===="
  $body = @{ question = $question } | ConvertTo-Json -Compress
  Invoke-RestMethod -Uri "http://127.0.0.1:8010/ask" -Method Post -ContentType "application/json" -Body $body |
    ConvertTo-Json -Depth 5
}

