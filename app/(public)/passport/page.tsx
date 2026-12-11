import ProgressClient from '@/components/progress/ProgressClient';
export default function Page(){return <ProgressClient photoEnabled={process.env.ACADEMY_SELF_REGISTRATION==='true'}/>;}
