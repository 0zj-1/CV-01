import { redirect } from 'next/navigation';
import { authenticated } from '../../lib/auth';
import { portfolio } from '../../lib/db';

import Manager from './Manager';
import './admin.css';
export const dynamic='force-dynamic';
export default async function AdminPage(){
 if(!await authenticated())redirect('/admin/login');
 const { groups, works } = await portfolio(false);
 return <Manager initial={works} initialGroups={groups}/>;
}
