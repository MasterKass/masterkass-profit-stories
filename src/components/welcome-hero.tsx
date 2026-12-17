import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import face from "@/assets/service-face.jpg";
import seminar from "@/assets/seminar.jpg";
import evotorMeeting from "@/assets/team-evotor-meeting.jpg";
import twoMen from "@/assets/two-men-meeting.jpg";
import anastasiaDiploma from "@/assets/anastasia-business-don.jpg";

export function WelcomeHero() {
  const scene = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = scene.current;
    if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const progress = Math.min(1, Math.max(0, -element.getBoundingClientRect().top / element.offsetHeight));
      element.style.setProperty("--scene-progress", String(progress));
    };
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.cancelAnimationFrame(frame);
    };
  }, []);


  return (
    <section ref={scene} className="welcome-hero" aria-labelledby="welcome-title">
      <div className="welcome-copy">
        <h1 id="welcome-title">Добро пожаловать в&nbsp;кассовый сервис</h1>
        <p>Заботимся о&nbsp;технологиях, пока вы заботитесь о&nbsp;клиентах</p>
        <Button asChild className="welcome-contact">
          <Link to="/support"><MessageCircle />Обратиться в сервис<ArrowUpRight /></Link>
        </Button>
      </div>
      <div className="team-scene" aria-label="Команда Мастер Касс и наши клиенты">
        <div className="team-photo team-photo-left">
          <div className="team-photo-float"><img src={seminar} alt="Семинар для предпринимателей по 54-ФЗ в Ростовской области" width={1284} height={943} /></div>
        </div>
        <div className="team-photo team-photo-right">
          <div className="team-photo-float"><img src={anastasiaDiploma} alt="Анастасия с дипломом премии «Бизнес Дона»" width={1280} height={960} style={{ objectPosition: "30% center" }} /></div>
        </div>
        <div className="team-photo team-photo-center">
          <div className="team-photo-float"><img src={face} alt="Инженер сервиса Мастер Касс" width={1284} height={835} fetchPriority="high" /></div>
        </div>
        <div className="team-photo team-photo-bottom-left team-photo-two-men">
          <div className="team-photo-float"><img src={twoMen} alt="Два улыбающихся участника мероприятия" width={1600} height={1200} style={{ aspectRatio: "4 / 3" }} /></div>
        </div>
        <div className="team-photo team-photo-bottom-right">
          <div className="team-photo-float"><img src={evotorMeeting} alt="Совместное фото на мероприятии Эвотора" width={1200} height={1600} style={{ objectPosition: "center 38%" }} /></div>
        </div>
      </div>
    </section>
  );
}