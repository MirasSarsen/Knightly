import Link from 'next/link';
import Logo from '@/components/layout/Logo';

const roles = [
  { href: '/passport', icon: '♙', title: 'Войти как ученик', description: 'Шахматный паспорт, оценки тренера, награды и подписка.' },
  { href: '/coach', icon: '♔', title: 'Войти как тренер', description: 'Личный кабинет тренера и закреплённые ученики.' },
];

export default function LoginPage() {
  return (
    <main className="shell section-space academy-access">
      <section className="panel academy-access-panel">
        <div className="grid justify-items-center gap-3 text-center">
          <Logo />
          <h1 className="text-3xl font-semibold">Добро пожаловать!</h1>
          <p className="muted">Выберите, как хотите войти в академию.</p>
        </div>
        <div className="grid gap-3 mt-6">
          {roles.map(role => (
            <Link key={role.href} href={role.href} className="academy-access-role">
              <span className="academy-access-icon" aria-hidden="true">{role.icon}</span>
              <span className="min-w-0"><strong>{role.title}</strong><span className="muted block mt-1">{role.description}</span></span>
              <span aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
        <p className="muted mt-5">Для входа ученика нужны личный код и действующая подписка. Если оплата ещё не подтверждена, откроется только страница оплаты. Если кода нет, зарегистрируйтесь или обратитесь в академию.</p>
        <Link href="/register" className="action primary mt-4 w-full academy-large-action">Зарегистрироваться</Link><Link href="/" className="action mt-3 w-full academy-large-action">На главную</Link><Link href="/dashboard" className="block muted mt-5 text-sm text-center">Вход администратора</Link>
      </section>
    </main>
  );
}
