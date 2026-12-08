import LoginForm from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="login">
      <h1 style={{ fontSize: "2rem", fontWeight: 900 }}>サプライズカレンダー</h1>
      <p>ギフトを準備する人のログインです。推しノートと同じメールアドレスとパスワードで入れます。受け取る人は、送られてきたリンクを開くだけでログインは要りません。</p>
      {error === "link" && <p className="err">メールのリンクが無効か期限切れです。もう一度ログインしてください。</p>}
      <LoginForm />
    </main>
  );
}
