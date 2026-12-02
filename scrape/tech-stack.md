# Tech stack frontend (bằng chứng runtime)

Chú giải: **[R]** đo trên trang live `https://potterypal.info/my/`; **[S]** từ mã đã lưu (khớp bản live); **[I]** suy luận.

## Kết luận
Ứng dụng JS thuần (vanilla), không framework, không bundler, không thư viện UI, không thư viện quản lý state. SPA một file `index.html`, router hash tự viết, trạng thái giữ trong các đối tượng toàn cục và IndexedDB.

| Hạng mục | Kết luận | Bằng chứng |
|---|---|---|
| Framework | Không có. `React`, `Vue`, `ng`, `jQuery` đều undefined; không có `[data-reactroot]`, `[data-v-app]`, `[ng-version]`, `[class*=svelte-]` | [R] |
| Mô hình mã | 36 file JS cục bộ (18 lõi + 18 view) nạp bằng `<script>` tuần tự; mỗi module là một đối tượng toàn cục (`App, Auth, DB, Data, Records, Library, Identity, Prefs, Sync, Router, UI, Images, Store, Track, Paywall, ProGates, …` và 40+ `*View`) | [R] `Object.keys(window)`, [S] |
| Router | Tự viết, hash. `Router` có `routes, currentView, register, navigate, resolve, init`; 23 route đăng ký | [R] |
| UI | Không có thư viện UI. Thành phần tự vẽ: `UI.sheet`, `UI.menu`, `UI.alert`, `UI.confirm`, `UI.segmented`, `UI.toggle`, `UI.avatar`, `UI.icon` (SVG inline) | [R][S] |
| CSS | 4 file thường (`app`, `components`, `community`, `pieces`), biến CSS, không preprocessor/Tailwind, không `@font-face`; phiên bản `?v=20261108d` (và `pieces.css ?v=20261120a`) | [R][S] |
| State | Không có Redux/Zustand/Pinia. Dữ liệu: IndexedDB (`DB`, 16 store + blob ảnh) làm cache cục bộ; nguồn thật là Supabase bảng `ud_<store>`; cờ nhẹ ở `localStorage` | [S] + [R] mạng |
| Đồng bộ | `App.getData` đọc `ud_*` (lọc `user_id`, `deleted_at is null`); `App.saveData` upsert `on_conflict=id`; `App.deleteData` PATCH `deleted_at`; `Sync` kéo theo `updated_at > mốc` và upsert lô | [R] request thật + [S] |
| Backend | Supabase: PostgREST (`/rest/v1`), Auth (`sb.auth`), Storage (bucket `user-photos`, `community-photos`), RPC. Thư viện `supabase-js@2` từ jsDelivr (UMD) | [R] script ngoài, [S] |
| Thanh toán | RevenueCat Web Billing `@revenuecat/purchases-js@1.67.1` (UMD, jsDelivr); đọc `ud_subscriptions` | [R] script, [S] |
| Phân tích | PostHog `posthog-js 1.456.5`, `api_host: /ingest` (reverse proxy cùng domain), có `dead-clicks-autocapture`, `surveys`; sự kiện tự đặt tên qua `Track.event` (~26 loại: `web_paywall_shown`, `test_tile_created`, `community_create_post_published`, …) | [R] `posthog.version/config`, [S] |
| Service worker | API có nhưng 0 đăng ký → không PWA offline | [R] |
| Theme | Biến CSS, theo `prefers-color-scheme`; `data-theme` rỗng | [R] |
| Landing | Canva Sites (`potterypal.my.canva.site`), `potterypal.info/` chuyển về đó | [R] lần đầu |
| Ứng dụng di động | iOS id6761583907, Android `com.grizzlystack.potterytracker` (web là "port của iOS StudioAPI/CommunityAPI") | [S] |

Script nạp lúc chạy: 41 = 36 cục bộ + `supabase-js`, `purchases-js`, `/ingest/static/array.js`, `dead-clicks-autocapture.js`, `surveys.js` [R].

## Cấu trúc mã `src/js/`
Lõi (18): `supabase-client, db, auth, constants, ui, images, records, data, identity, prefs, pp-api, crop, track, store, layout, router, sync, app`. View (18): `login, projects, glazes, project-detail, glaze-detail, collection-detail, library-sheets, piece-form, stage-sheets, community, community-pages, studio, library-views, test-tiles, test-tile-import, helpful-tips, paywall, settings`.

## Suy luận / chưa chắc [I]
- Không có bước build: cache-busting bằng tham số `?v=` đặt tay [S].
- "Không dùng thư viện" dựa trên danh sách script và globals; không thể loại trừ code đóng gói trong 36 file, nhưng đã diff từng file khớp bản live và đọc cấu trúc.
