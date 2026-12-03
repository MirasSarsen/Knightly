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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError("");
    const values = Object.fromEntries(new FormData(e.currentTarget));
    try { const r = await fetch("/api/applications", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(values)}); const d = await r.json(); if (!r.ok) throw new Error(d.error); setSubmitted(true); }
    catch (e) {setError(e instanceof Error ? e.message : "Не удалось отправить заявку");}
    finally {setBusy(false);}
  }

  if (submitted) {
    return (
      <Container className="flex min-h-screen items-center justify-center py-16">
        <Card className="w-full max-w-md text-center">
          <h1 className="text-2xl font-semibold text-foreground">
            Заявка отправлена
          </h1>
          <p className="mt-3 text-muted-foreground">
            Мы получили вашу заявку. Она сохранена в системе и доступна администратору академии.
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
            type="number" min={3} max={120}
            placeholder="Например, 12"
          />
          <Input
            label="Опыт в шахматах"
            name="experience"
            placeholder="Например: новичок, 3 разряд, рейтинг 1400"
          />

          <p className="text-xs text-muted-foreground">Данные будут доступны администратору академии для обработки заявки.</p>
          {error && <p role="alert" className="error">{error}</p>}
          <Button type="submit" disabled={busy} variant="primary" className="mt-2">
            {busy ? "Отправка…" : "Отправить заявку"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Уже учитесь в академии?{" "}
          <Link href="/passport" className="font-medium text-foreground hover:underline">
            Войти как ученик
          </Link>
        </p>
        <Link href="/login" className="action mt-3 w-full">Все варианты входа</Link>
      </Card>
    </Container>
  );
}
