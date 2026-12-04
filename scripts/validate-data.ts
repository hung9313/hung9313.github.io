import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPortalCatalog } from '../src/lib/portal-catalog';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.resolve(__dirname, '../src/data/data.json');

try {
  const rawText = fs.readFileSync(dataPath, 'utf-8');
  const parsed = JSON.parse(rawText);
  const catalog = createPortalCatalog(parsed);

  console.log(
    `[validate:data] OK — ${catalog.tabs.length} 個主分頁，共 ${catalog.totalItems} 筆項目（啟用 ${catalog.activeItems} 筆）`,
  );

  if (catalog.warnings.length > 0) {
    console.log(
      `[validate:data] 提醒：目前有 ${catalog.warnings.length} 個連結仍使用範例佔位網址 (https://example.com/...)，上線前請記得替換：`,
    );
    for (const warning of catalog.warnings) {
      console.log(`  - ${warning}`);
    }
  }
} catch (error) {
  console.error('[validate:data] data.json 驗證失敗：');
  console.error(error);
  process.exit(1);
}
