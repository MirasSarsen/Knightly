import {createHmac,timingSafeEqual,randomBytes} from 'node:crypto';
import {cookies} from 'next/headers';
const name='knightly_session';
const sign=(value:string)=>createHmac('sha256',process.env.KNIGHTLY_SESSION_SECRET||'').update(value).digest('hex');
const eq=(a:string,b:string)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
export function configured(){return Boolean(process.env.KNIGHTLY_ADMIN_PASSWORD&&process.env.KNIGHTLY_ADMIN_PASSWORD.length>=12&&process.env.KNIGHTLY_SESSION_SECRET&&process.env.KNIGHTLY_SESSION_SECRET.length>=32);}
export function validPassword(password:unknown){return configured()&&typeof password==='string'&&eq(password,process.env.KNIGHTLY_ADMIN_PASSWORD!);}
export async function isAdmin(){if(!configured())return false;const value=(await cookies()).get(name)?.value;if(!value)return false;const [expiry,nonce,signature]=value.split('.');return Boolean(expiry&&nonce&&signature&&Number(expiry)>Date.now()&&eq(signature,sign(`${expiry}.${nonce}`)));}
export async function login(){const payload=`${Date.now()+8*3600*1000}.${randomBytes(16).toString('hex')}`;(await cookies()).set(name,`${payload}.${sign(payload)}`,{httpOnly:true,sameSite:'strict',secure:process.env.KNIGHTLY_SECURE_COOKIE==='true',path:'/',maxAge:8*3600});}
export async function logout(){(await cookies()).delete(name);}
export function sameOrigin(request:Request){const origin=request.headers.get('origin');if(!origin)return false;try{return new URL(origin).host===(request.headers.get('host')||new URL(request.url).host);}catch{return false;}}
