import type { ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, LogIn, LogOut } from "lucide-react";
import { logoutSession } from "@/lib/session.functions";
import { clearPreviewSession } from "@/lib/preview-session";
import { BrandMark } from "@/components/brand-mark";

/**
 * Верхняя полупрозрачная вуаль: слева кружок возврата, справа (по желанию) кнопка «Войти».
 * destination="request" ведёт кружок к плашке «Подать заявку на сервис», по умолчанию — на главную.
 */
export function BackHome({
  showLogin = false,
  destination = "home",
  brand = false,
  showLogout = false,
  children,
}: {
  /** Рабочие кнопки кабинета в правом верхнем углу (например, календарь). */
  children?: ReactNode;
  showLogout?: boolean;
  brand?: boolean;
  showLogin?: boolean;
  destination?: "home" | "request";
}) {
  return (
    <div className="mk-top-veil">
      {destination === "request" ? (
        <Link to="/service" hash="request" className="mk-back-home" aria-label="Вернуться к подаче заявки">
          <ChevronLeft aria-hidden="true" />
        </Link>
      ) : (
        <Link to="/" className="mk-back-home" aria-label="Вернуться на главную">
          <ChevronLeft aria-hidden="true" />
        </Link>
      )}
      {brand && <span className="mk-veil-brand"><BrandMark size={24} />МастерКасс</span>}
      {showLogin && (
        <Link to="/login" className="mk-veil-login">
          <LogIn aria-hidden="true" />
          Войти
        </Link>
      )}
      {showLogout && <LogoutButton />}
      {children}
    </div>
  );
}

/** Выход с этого устройства: сервер удаляет сессию, следующий вход — снова по звонку. */
export function LogoutButton({ className = "mk-veil-login" }: { className?: string }) {
  const logout = useServerFn(logoutSession);
  const cache = useQueryClient();
  const navigate = useNavigate();
  return (
    <button type="button" className={className} onClick={async () => { await cache.cancelQueries(); await logout(); cache.clear(); clearPreviewSession(); navigate({ to: "/login", replace: true }); }}>
      <LogOut aria-hidden="true" />
      Выйти
    </button>
  );
}
