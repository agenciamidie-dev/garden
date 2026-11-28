"use client";

/**
 * Formulário de login, com a aba de primeiro acesso.
 */
import { useActionState, useState } from "react";
import { entrar, primeiroAcesso, type EstadoLogin } from "./actions";

const inicial: EstadoLogin = { erro: null };

const campo =
  "border-line bg-surface focus:border-primary h-10 w-full rounded-lg border px-3 text-sm outline-none";

export function FormularioLogin() {
  const [modo, setModo] = useState<"entrar" | "primeiro">("entrar");
  const [estadoEntrar, acaoEntrar, entrando] = useActionState(entrar, inicial);
  const [estadoPrimeiro, acaoPrimeiro, criando] = useActionState(primeiroAcesso, inicial);

  if (modo === "primeiro") {
    return (
      <form action={acaoPrimeiro} className="mt-6 space-y-3">
        {/* key muda a cada resposta: o campo remonta com o valor devolvido */}
        <p className="text-muted text-sm">Crie sua conta. Isso só funciona uma vez.</p>
        <input
          name="nome"
          defaultValue={estadoPrimeiro.nome}
          key={`n${estadoPrimeiro.nome}`}
          placeholder="Seu nome"
          autoComplete="name"
          className={campo}
          required
        />
        <input
          name="email"
          defaultValue={estadoPrimeiro.email}
          key={`e${estadoPrimeiro.email}`}
          type="email"
          placeholder="E-mail"
          autoComplete="email"
          className={campo}
          required
        />
        <input
          name="senha"
          type="password"
          placeholder="Senha (10 caracteres ou mais)"
          autoComplete="new-password"
          className={campo}
          required
        />
        <input
          name="confirmar"
          type="password"
          placeholder="Repita a senha"
          autoComplete="new-password"
          className={campo}
          required
        />
        {estadoPrimeiro.erro ? <p className="text-danger text-sm">{estadoPrimeiro.erro}</p> : null}
        <button
          disabled={criando}
          className="bg-primary text-primary-ink hover:bg-primary-hover h-10 w-full rounded-lg text-sm font-medium disabled:opacity-60"
        >
          {criando ? "Criando..." : "Criar conta e entrar"}
        </button>
        <button
          type="button"
          onClick={() => setModo("entrar")}
          className="text-muted w-full text-sm hover:underline"
        >
          Já tenho conta
        </button>
      </form>
    );
  }

  return (
    <form action={acaoEntrar} className="mt-6 space-y-3">
      <input
        name="email"
        defaultValue={estadoEntrar.email}
        key={`e${estadoEntrar.email}`}
        type="email"
        placeholder="E-mail"
        autoComplete="email"
        className={campo}
        required
      />
      <input
        name="senha"
        type="password"
        placeholder="Senha"
        autoComplete="current-password"
        className={campo}
        required
      />
      {estadoEntrar.erro ? <p className="text-danger text-sm">{estadoEntrar.erro}</p> : null}
      <button
        disabled={entrando}
        className="bg-primary text-primary-ink hover:bg-primary-hover h-10 w-full rounded-lg text-sm font-medium disabled:opacity-60"
      >
        {entrando ? "Entrando..." : "Entrar"}
      </button>
      <button
        type="button"
        onClick={() => setModo("primeiro")}
        className="text-muted w-full text-sm hover:underline"
      >
        Primeiro acesso
      </button>
    </form>
  );
}
