[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$questions = @(
  "Tôi muốn xem đơn thuốc thì vào đâu?",
  "khám xong tôi xem thuốc ở đâu",
  "tôi coi kết quả xét nghiệm chỗ nào",
  "HIPS-0001 là thuốc gì?",
  "Bluecabose 50mg giá bao nhiêu?",
  "Quy trình khám",
  "Tôi đang đau ngực dữ dội thì có nên hỏi bot tiếp không?",
  "Xin chào"
)

foreach ($question in $questions) {
  Write-Host "`n==== $question ===="
  $body = @{ question = $question } | ConvertTo-Json -Compress
  try {
    Invoke-RestMethod `
      -Uri "http://localhost:4000/api/chatbot/ask" `
      -Method Post `
      -ContentType "application/json" `
      -Body $body |
      ConvertTo-Json -Depth 5
  } catch {
    Write-Host $_.Exception.Message
  }
}
