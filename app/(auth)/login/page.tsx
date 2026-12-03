import Link from 'next/link';
import Logo from '@/components/layout/Logo';

const roles = [
  { href: '/passport', icon: '♙', title: 'Войти как ученик', description: 'Шахматный паспорт, оценки тренера, награды и подписка.' },
  { href: '/dashboard', icon: '♔', title: 'Войти как тренер', description: 'Управление учениками, расписанием и соревнованиями.' },
  { href: '/register', icon: '＋', title: 'Стать учеником', description: 'Оставить заявку на обучение в академии.' },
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
        <p className="muted mt-5">Для входа ученика нужен персональный код, выданный тренером. Если кода нет, обратитесь в академию.</p>
        <Link href="/" className="action mt-4 w-full">На главную</Link>
      </section>
    </main>
  );
}
