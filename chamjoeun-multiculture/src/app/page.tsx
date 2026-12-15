import Link from "next/link";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { detailedPrograms } from "@/lib/content";
import { HomeIntro } from "@/components/home-intro";
import { Reveal } from "@/components/reveal";
import { LmsShowcase } from "@/components/lms-showcase";
import { Partners } from "@/components/partners";
import "@/components/home-continuation.css";
import { brandSettings } from "@/lib/brand";
export default async function Home() {
  const brand = await brandSettings();
  return (
    <>
      <HomeIntro
        heroVideo={brand.heroVideo || undefined}
        heroPoster={brand.heroPoster || undefined}
      />
      <div className="home-continuation">
        <section className="programs-editorial section" id="programs">
          <div className="container">
            <Reveal className="section-heading">
              <div>
                <span className="eyebrow">EDUCATION & COMMUNITY</span>
                <h2>
                  배움의 깊이를 더하고,
                  <br />
                  일상의 가능성을 넓힙니다.
                </h2>
              </div>
              <div>
                <p>
                  평생교육·민간자격·지역사회서비스·도서납품.
                  <br />
                  교육과 지역의 다양한 필요를 한 기관에서 이어갑니다.
                </p>
                <Link href="/business" className="text-link">
                  전체 사업 보기 <ArrowUpRight size={17} />
                </Link>
              </div>
            </Reveal>
            <div className="editorial-program-grid">
              {detailedPrograms.map((p, i) => (
                <Reveal key={p.slug} delay={(i % 2) * 100}>
                  <article className="editorial-program">
                    <Link
                      href={`/business#${p.slug}`}
                      className="editorial-program-image"
                    >
                      <img src={`/images/${p.image}`} alt="" loading="lazy" />
                      <span>{p.number}</span>
                      <i>
                        <ArrowUpRight size={25} />
                      </i>
                    </Link>
                    <div className="editorial-program-copy">
                      <div>
                        <span className="eyebrow">{p.en.toUpperCase()}</span>
                        <h3>{p.name}</h3>
                      </div>
                      <p>{p.summary}</p>
                      <ul>
                        {p.items.slice(0, 3).map(([title]) => (
                          <li key={title}>{title}</li>
                        ))}
                      </ul>
                      <Link href={`/business#${p.slug}`} className="text-link">
                        자세히 알아보기 <ArrowRight size={16} />
                      </Link>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
        <section className="lms-editorial section" id="education">
          <div className="container">
            <Reveal className="section-heading">
              <div>
                <span className="eyebrow">ONLINE LEARNING</span>
                <h2>
                  필요할 때, 어디서나.
                  <br />
                  나의 배움은 계속됩니다.
                </h2>
              </div>
              <p>
                기관의 교육 프로그램을 온라인에서도 이어갑니다.
                <br />
                교육과정 확인부터 수강과 학습 현황까지, 한곳에서.
              </p>
            </Reveal>
            <Reveal>
              <LmsShowcase film={brand.institutionFilm || undefined} />
            </Reveal>
          </div>
        </section>
        <section className="partners-section">
          <div className="container">
            <Reveal>
              <Partners />
            </Reveal>
          </div>
        </section>
      </div>
    </>
  );
}
