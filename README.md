# Đả Chiến Giang Hồ

Minigame kiếm hiệp 2D chơi ngay trên trình duyệt: chọn môn phái, luyện công đánh quái, thăng cấp, mua thuốc và hạ **Hắc Hổ Vương**.

**Chơi ngay:** https://luutru2281.github.io/gamedachien/

## Cách chơi

| Thao tác | Tác dụng |
|---|---|
| Chuột trái vào mặt đất (giữ để đi theo con trỏ) | Di chuyển |
| Chuột trái vào quái | Chọn mục tiêu và tự đánh thường |
| Chuột phải / phím **1–4** | Ra chiêu (chuột phải vào ô chiêu để gán chiêu cho chuột phải) |
| Phím **5 / 6** | Uống Kim Sang Dược (máu) / Thanh Tâm Tán (nội lực) |
| **Z** | Bật/tắt tự động đánh quái |
| **Tab** / **Space** | Chọn quái gần nhất |
| **W A S D** / mũi tên | Di chuyển bằng bàn phím |
| Lăn chuột | Phóng to / thu nhỏ |
| Bấm vào bản đồ nhỏ | Tự tìm đường tới đó |
| Bấm vào **Lão Dược Sư** | Mở Dược Điếm |

Môn phái: **Kiếm Khách** (cận chiến nhanh), **Thuật Sĩ** (pháp thuật tầm xa), **Đao Khách** (trâu bò, chém lan).

Khu luyện công quanh Thanh Phong Trấn: Rừng Trúc Đông (cấp 1–4), Đồi Cỏ Bắc (3–7), Hẻm Núi Tây (6–11), Thung Lũng Nam (10–16), Hang Hắc Hổ (boss cấp 18).

Tiến trình được lưu tự động trong trình duyệt (localStorage).

## Chèn vào blog

```html
<iframe src="https://luutru2281.github.io/gamedachien/" width="1024" height="768"
        style="max-width:100%;aspect-ratio:4/3;height:auto;border:0" allowfullscreen
        title="Đả Chiến Giang Hồ"></iframe>
```

## Phát triển

Cần Node.js 20 trở lên.

```bash
npm install
npm run dev        # chạy thử ở http://localhost:5173
npm run lint       # kiểm tra lỗi code
npm run build      # build ra thư mục dist/
npm run test:e2e   # chơi thử tự động bằng Playwright
```

Mỗi lần đẩy code lên nhánh `main`, GitHub Actions sẽ tự kiểm tra (ESLint, build, chơi thử tự động). Chỉ khi tất cả đều đạt, game mới được cập nhật lên GitHub Pages. CodeQL quét bảo mật, Dependabot báo khi thư viện có bản cập nhật.

Công nghệ: [Phaser 4](https://phaser.io) + [Vite](https://vite.dev). Toàn bộ hình ảnh được vẽ bằng code, không dùng ảnh bên ngoài.

Mọi tên gọi, nhân vật và bản đồ trong game là sáng tác riêng.
