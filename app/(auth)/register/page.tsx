"use client";

import { useState } from "react";
import Link from "next/link";
import Container from "@/components/ui/Container";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Logo from "@/components/layout/Logo";

export default function RegisterPage() {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // TODO: отправка данных на бэкенд (API route / сервис)
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <Container className="flex min-h-screen items-center justify-center py-16">
        <Card className="w-full max-w-md text-center">
          <h1 className="text-2xl font-semibold text-foreground">
            Заявка отправлена
          </h1>
          <p className="mt-3 text-muted-foreground">
            Мы получили вашу заявку. Тренер свяжется с вами в ближайшее
            время, чтобы подтвердить участие и выдать доступ к платформе.
          </p>
          <Button as="a" href="/" variant="secondary" className="mt-6">
            Вернуться на главную
          </Button>
        </Card>
      </Container>
    );
  }

  return (
    <Container className="flex min-h-screen items-center justify-center py-16">
      <Card className="w-full max-w-md">
        <div className="flex flex-col items-center gap-2 text-center">
          <Logo />
          <h1 className="mt-2 text-2xl font-semibold text-foreground">
            Заявка на вступление
          </h1>
          <p className="text-sm text-muted-foreground">
            Оставьте свои данные — тренер рассмотрит заявку и свяжется
            с вами для оформления доступа к платформе.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
          <Input
            label="Имя и фамилия"
            name="fullName"
            placeholder="Иван Иванов"
            required
          />
          <Input
            label="Телефон или email"
            name="contact"
            placeholder="+7 ... или email@example.com"
            required
          />
          <Input
            label="Возраст"
            name="age"
            type="number"
            placeholder="Например, 12"
          />
          <Input
            label="Опыт в шахматах"
            name="experience"
            placeholder="Например: новичок, 3 разряд, рейтинг 1400"
          />

          <Button type="submit" variant="primary" className="mt-2">
            Отправить заявку
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Уже есть доступ?{" "}
          <Link href="/dashboard" className="font-medium text-foreground hover:underline">
            Войти
          </Link>
        </p>
      </Card>
    </Container>
  );
}
