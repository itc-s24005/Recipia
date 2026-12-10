"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type PopularRecipe = {
  id: number | string;
  title: string;
  image_url?: string | null;
  profiles?: {
    name?: string | null;
    avatar_url?: string | null;
  } | null;
};

type Props = {
  popularRecipes: PopularRecipe[];
  isPopularLoading: boolean;
};

export function PopularRecipesSection({
  popularRecipes,
  isPopularLoading,
}: Props) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // 2枚ずつのグループ（スライドページ）に分割
  const slides = useMemo(() => {
    const chunks: { recipe: PopularRecipe; rank: number }[][] = [];
    for (let i = 0; i < popularRecipes.length; i += 2) {
      chunks.push(
        popularRecipes.slice(i, i + 2).map((recipe, offset) => ({
          recipe,
          rank: i + offset + 1,
        }))
      );
    }
    return chunks;
  }, [popularRecipes]);

  const totalSlides = slides.length;

  // 配列数が減ってインデックスが範囲外になった場合は 0 に丸める（useEffect不要）
  const safeSlide = currentSlide < totalSlides ? currentSlide : 0;

  // 自動ループ再生（2ページ以上ある場合のみ動作）
  useEffect(() => {
    if (totalSlides <= 1 || isPaused) return;

    const timer = setInterval(() => {
      setCurrentSlide((prev) => {
        const validPrev = prev < totalSlides ? prev : 0;
        return (validPrev + 1) % totalSlides;
      });
    }, 4500);

    return () => clearInterval(timer);
  }, [totalSlides, isPaused]);

  const handlePrev = () => {
    setCurrentSlide((prev) => {
      const validPrev = prev < totalSlides ? prev : 0;
      return (validPrev - 1 + totalSlides) % totalSlides;
    });
  };

  const handleNext = () => {
    setCurrentSlide((prev) => {
      const validPrev = prev < totalSlides ? prev : 0;
      return (validPrev + 1) % totalSlides;
    });
  };

  return (
    <section className="mb-12">
      {/* セクションヘッダー */}
      <div className="mb-1 items-center justify-between">
        <h2 className="text-2xl font-bold">最近人気のレシピ</h2>
      </div>
      <p className='mb-6 text-sm font-light text-gray-600'>直近1週間で多くのいいねを獲得したレシピ</p>

      {isPopularLoading ? (
        <div className="flex min-h-[180px] items-center justify-center">
          <p className="text-sm text-gray-500">読み込み中...</p>
        </div>
      ) : popularRecipes.length === 0 ? (
        <div className="flex min-h-[120px] items-center justify-center rounded-xl bg-white">
          <p className="text-sm text-gray-500">
            直近1週間にいいねされたレシピはありません。
          </p>
        </div>
      ) : (
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="relative"
        >
          {/* カルーセル表示枠 */}
          <div className="overflow-hidden rounded-xl">
            <div
              className="flex transition-transform duration-500 ease-in-out"
              style={{
                transform: `translateX(-${safeSlide * 100}%)`,
              }}
            >
              {slides.map((group, slideIndex) => (
                <div
                  key={slideIndex}
                  className="grid w-full shrink-0 grid-cols-1 gap-4 sm:grid-cols-2"
                >
                  {group.map(({ recipe, rank }) => (
                    <Link
                      key={recipe.id}
                      href={`/recipe/${recipe.id}`}
                      className="group relative block aspect-[16/8] overflow-hidden rounded-xl bg-gray-200 shadow-sm"
                    >
                      {recipe.image_url ? (
                        <img
                          src={recipe.image_url}
                          alt={recipe.title}
                          className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-500">
                          レシピ画像
                        </div>
                      )}

                      {/* 一番人気の高いレシピ（1位）のみ左上にバッジを表示 */}
                      {rank === 1 && (
                        <div className="absolute left-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-sm font-bold text-white shadow-md">
                          <img
                            src="/icon_like.png"
                            alt="いいねアイコン"
                            className="h-4 w-4 brightness-0 invert"
                          />
                          <p>人気 No.1</p>
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-black/5 to-transparent" />

                      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                        <h3
                          className="truncate text-xl font-bold drop-shadow"
                          title={recipe.title}
                        >
                          {recipe.title}
                        </h3>
                        <div className="mt-2 flex min-w-0 items-center gap-2">
                          {recipe.profiles?.avatar_url ? (
                            <img
                              src={recipe.profiles.avatar_url}
                              alt=""
                              className="h-7 w-7 shrink-0 rounded-full border border-white/70 object-cover"
                            />
                          ) : (
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/70 bg-white/20">
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="h-5 w-5 text-white"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M12 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM3 21a9 9 0 1 1 18 0H3Z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            </div>
                          )}
                          <span className="truncate text-sm font-medium drop-shadow">
                            {recipe.profiles?.name ?? "ユーザー"}
                          </span>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* ページインジケーター（ドット：2ページ以上ある場合のみ表示） */}
          {totalSlides > 1 && (
            <div className="mt-4 flex justify-center gap-2">
              {slides.map((_, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setCurrentSlide(index)}
                  aria-label={`${index + 1}ページ目を表示`}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    safeSlide === index
                      ? "w-6 bg-[#669E53]"
                      : "w-2 bg-gray-300 hover:bg-gray-400"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}