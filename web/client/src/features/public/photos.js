/**
 * Ảnh thương hiệu là tùy chọn. Bản bàn giao Batch A CHƯA có ảnh: môi trường xây dựng không truy cập được
 * nguồn ảnh có giấy phép. Khi thêm tệp vào src/assets/photos/ với đúng tên dưới đây, trang chủ tự dùng ảnh:
 *   hero.(jpg|jpeg|webp|avif)      ảnh chủ đạo của hero, khổ dọc hoặc vuông, tông tối
 *   training.(jpg|jpeg|webp|avif)  ảnh phần "Tinh thần", khổ dọc
 * Ghi nguồn và giấy phép của từng ảnh vào src/assets/photos/CREDITS.md.
 */
const files = import.meta.glob('../../assets/photos/*.{jpg,jpeg,webp,avif}', { eager: true, query: '?url', import: 'default' });

const find = (name) => {
  const entry = Object.entries(files).find(([path]) => path.split('/').pop().split('.')[0] === name);
  return entry ? entry[1] : null;
};

export const photos = { hero: find('hero'), training: find('training') };
