# Ôn 3000 từ vựng

Trang web ôn khoảng 3000 từ tiếng Anh thông dụng (A1 đến B2) bằng lặp lại ngắt quãng.

- Mỗi từ có phiên âm IPA giọng Mỹ, nghĩa tiếng Việt, câu ví dụ và bản dịch.
- Mỗi ngày học 10 từ mới (đổi được trong Cài đặt), cộng các từ đến hạn ôn.
- Chấm Quên / Khó / Nhớ / Dễ để hẹn lần ôn tiếp theo (thuật toán kiểu SM-2, giống Anki).
- Nghe phát âm bằng giọng tiếng Anh Mỹ có sẵn trong máy.
- Có chế độ nhìn nghĩa rồi gõ từ.

## Chạy trên máy

Trang tải `words.json` nên cần mở qua một máy chủ web, ví dụ:

```
python3 -m http.server 8000
```

rồi mở http://localhost:8000.

## Dữ liệu

`words.json` là một mảng, mỗi phần tử là `[từ, từ loại, IPA, nghĩa tiếng Việt, câu ví dụ, câu ví dụ tiếng Việt, cấp độ]`.
Danh sách từ, nghĩa và ví dụ do Claude soạn; cấp độ là ước lượng.

Ngoài trang trên Claude, tiến độ chỉ lưu trong trình duyệt (localStorage). Vào Cài đặt để sao chép bản sao lưu.
