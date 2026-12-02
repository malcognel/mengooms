# MENGOOMS: bản đồ kiến trúc

Cập nhật: 2026-12-02. Nguồn: đọc `index.html`, `js/routes.js`, `js/core/store.js`, `js/data/records.js`, `js/mock/idb.js` và danh sách file.

## Luồng dữ liệu
```
View (js/views/*) → Store (js/core/store.js) → rest() (js/core/http.js)
   → mock rpc/server (js/mock/*) → IndexedDB `mengooms_clone` (stores: tables, objects)
```
- Bảng người dùng đặt tên `ud_<tên>`. `Store.save` là upsert (`on_conflict=id`), `Store.remove` là xóa mềm (`deleted_at`), `Store.list` bỏ dòng đã xóa.
- Ảnh: `Images` (`js/core/images.js`) lưu nhị phân vào store `objects`, đường dẫn lưu trong bản ghi.
- Seed: `js/mock/seed.js`, nạp lại khi `SEED_VERSION` đổi (xem `js/mock/server.js`).

## Cây `js/`
| Thư mục | Vai trò |
|---|---|
| `main.js`, `routes.js` | Khởi động, bảng route |
| `core/` | `router` (hash router, hằng `LANDING`), `auth`, `store`, `http`, `images`, `prefs`, `identity`, `dom` |
| `data/` | `constants`, `records` (hàm dựng bản ghi), `derive` (chỉ mục, tính toán), `library` |
| `mock/` | `idb`, `server`, `rpc`, `seed`, `errors` (backend giả) |
| `ui/` | `shell` (topbar, sidebar), `overlay` (sheet, menu, dialog, toast), `controls`, `icons`, `lightbox`, `crop` |
| `views/` | Mỗi màn một file; `support.js` (mount, trạng thái rỗng và lỗi), `piece-actions`, `stage-sheets`, `combine-sheet`, `library-sheets`, `test-tile-import`, `helpful-tips` |

`css/`: `base.css` (import `tokens.css`), `components`, `auth`, `pieces`, `forms`, `library`, `community` (rỗng, 0 byte).

## Route
`#login`, `#community`, `#projects`, `#project/<id>`, `#collection/<id>`, `#new-project`, `#edit-project/<id>`, `#new-collection`, `#edit-collection/<id>`, `#clays`, `#glazes`, `#glaze/<id>`, `#glaze-components`, `#clay-costs`, `#edit-stages`, `#settings`, `#kilns`. Hash lạ chuyển về `#projects`. View có dạng `{ render(param), cleanup?() }`.

## Module dùng chung
- `overlay`: `openSheet`, `openMenu`, `confirmDialog`, `alertDialog`, `toast`.
- `support`: `mount`, `emptyHtml`, `errorHtml`, `backHeader`.
- `Images`: `pick`, `fromFile`, `save(kind,id,{full,thumb})`, `blob(path)`, `tag(path)`, `hydrate`, `url`.
- `Crop`: `Crop.apply(track, photos)`, `Crop.start(hero, track, slide, photo, onSave)`; khung tham chiếu 360, scale 1 đến 3; lưu `crop_offset_x/y`, `crop_scale` vào bản ghi ảnh.
- `glazeContext()` (trong `derive.js`): các chỉ mục như `photosByProject`, `appsByItem`, `stagesByProject`.

## Lược đồ bản ghi chính (`Records.*`)
`project`, `collection`, `collectionItem`, `stageEntry`, `glazeApplication`, `photo`, `testTile`, `clay`, `glaze`, `kiln`, `recipeComponent`, `componentMaterial`, `persistedCombo`, `materialCost`, `stageConfig`. Mọi bản ghi có `id`, `created_at`, `updated_at` (thêm `deleted_at` trừ `testTile`). Chi tiết cột xem `js/data/records.js`.

## Lưu trữ phía trình duyệt ngoài IndexedDB
- localStorage: `pp_session` (`core/auth.js`), `pp_identity` (`core/identity.js`), `pp_prefs` (`core/prefs.js`), `pp_test_tile_imported_source_ids` (`views/test-tile-import.js`). Tiền tố `pp_` là viết tắt của tên cũ, chưa đổi vì không chứa chữ "pottery pal"; đổi sẽ làm mất phiên đăng nhập và cài đặt hiện có.
