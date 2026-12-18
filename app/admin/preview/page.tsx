import { redirect } from 'next/navigation';
import { authenticated } from '../../../lib/auth';
import PreviewClient from './PreviewClient';
import '../../works/[slug]/project.css';

export const dynamic = 'force-dynamic';

// 後台排版編輯器內嵌的即時預覽，內容由父頁面以 postMessage 傳入。
export default async function PreviewPage() {
  if (!await authenticated()) redirect('/admin/login');
  return <PreviewClient />;
}
