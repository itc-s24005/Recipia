
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import RecipeCard, { RecipeCardData } from "./RecipeCard";
import Image from "next/image";

type UserRecipeListProps = {
  userId: string;
  initialRecipes: RecipeCardData[];
  initialHasMore: boolean;
  manageRecipes?: boolean;
};

type LoadMoreResponse = {
  recipes: RecipeCardData[];
  hasMore: boolean;
};

export default function UserRecipeList({
  userId,
  initialRecipes,
  initialHasMore,
  manageRecipes = false,
}: UserRecipeListProps) {
  const [recipes, setRecipes] = useState(initialRecipes);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [recipeToDelete, setRecipeToDelete] =
    useState<RecipeCardData | null>(null);
  const [deleting, setDeleting] = useState(false);

  // 現在メニューを開いているレシピID
  const [openMenuId, setOpenMenuId] = useState<
    RecipeCardData["id"] | null
  >(null);

  const loadingRef = useRef(false);
  const nextFromRef = useRef(initialRecipes.length);

  // メニュー外をクリックしたら閉じる
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;

      if (!target.closest("[data-recipe-menu]")) {
        setOpenMenuId(null);
      }
    };

    document.addEventListener("click", handleClickOutside);

    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, []);

  // レシピを追加取得する
  const loadMore = async () => {
    if (loadingRef.current || !hasMore) {
      return;
    }

    loadingRef.current = true;
    setLoading(true);
    setError("");

    try {
      const from = nextFromRef.current;

      const response = await fetch(
        `/api/users/${userId}/recipes?from=${from}`,
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("レシピの取得に失敗しました。");
      }

      const data: LoadMoreResponse = await response.json();

      if (
        !Array.isArray(data.recipes) ||
        typeof data.hasMore !== "boolean"
      ) {
        throw new Error("取得したデータの形式が正しくありません。");
      }

      setRecipes((current) => {
        const existingIds = new Set(
          current.map((recipe) => recipe.id)
        );

        const newRecipes = data.recipes.filter(
          (recipe) => !existingIds.has(recipe.id)
        );

        return [...current, ...newRecipes];
      });

      nextFromRef.current += data.recipes.length;
      setHasMore(data.hasMore);
    } catch (err) {
      console.error(err);

      setError(
        "レシピを読み込めませんでした。もう一度お試しください。"
      );
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  };

  // レシピを削除する
  const deleteRecipe = async () => {
    if (!recipeToDelete || deleting) {
      return;
    }

    setDeleting(true);
    setError("");

    try {
      const deletedRecipeId = recipeToDelete.id;

      const response = await fetch(
        `/api/recipes/${deletedRecipeId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("削除に失敗しました。");
      }

      // 削除したレシピを一覧から取り除く
      const remainingRecipes = recipes.filter(
        (recipe) => recipe.id !== deletedRecipeId
      );

      setRecipes(remainingRecipes);

      // 削除した分、次回取得する開始位置を1つ戻す
      nextFromRef.current = Math.max(
        0,
        nextFromRef.current - 1
      );

      setRecipeToDelete(null);
      setOpenMenuId(null);

      // 削除によって空いた枠に次のレシピを補充する
      if (hasMore && !loadingRef.current) {
        loadingRef.current = true;

        try {
          const from = nextFromRef.current;

          const refillResponse = await fetch(
            `/api/users/${userId}/recipes?from=${from}`,
            {
              cache: "no-store",
            }
          );

          if (!refillResponse.ok) {
            throw new Error("次のレシピの取得に失敗しました。");
          }

          const data: LoadMoreResponse =
            await refillResponse.json();

          if (
            !Array.isArray(data.recipes) ||
            typeof data.hasMore !== "boolean"
          ) {
            throw new Error("取得したデータの形式が正しくありません。");
          }

          // まだ表示されていないレシピを1件だけ取得する
          const existingIds = new Set(
            remainingRecipes.map((recipe) => recipe.id)
          );

          const nextRecipe = data.recipes.find(
            (recipe) => !existingIds.has(recipe.id)
          );

          if (nextRecipe) {
            setRecipes((current) => {
              if (
                current.some(
                  (recipe) => recipe.id === nextRecipe.id
                )
              ) {
                return current;
              }

              return [...current, nextRecipe];
            });

            nextFromRef.current += 1;
          }

          const remainingInResponse = data.recipes.some(
            (recipe) =>
              recipe.id !== nextRecipe?.id &&
              !existingIds.has(recipe.id)
          );

          setHasMore(
            remainingInResponse || data.hasMore
          );
        } catch (refillError) {
          console.error(refillError);

          setError(
            "次のレシピを自動取得できませんでした。「もっと見る」から再度お試しください。"
          );
        } finally {
          loadingRef.current = false;
        }
      }

      setRecipeToDelete(null);
    } catch (err) {
      console.error(err);
      setError("削除に失敗しました。もう一度お試しください。");
    } finally {
      setDeleting(false);
    }
  };

  if (recipes.length === 0) {
    return (
      <div className="rounded-xl bg-gray-50 px-4 py-16 text-center">
        <p className="text-gray-500">
          投稿したレシピはまだありません
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {recipes.map((recipe) => (
          <div key={recipe.id} className="relative">
            {/* レシピカード */}
            <RecipeCard recipe={recipe} />

            {/* 編集・削除メニュー */}
            {manageRecipes && (
              <div
                className="absolute right-3 top-3 z-20"
                data-recipe-menu
              >
                <button
                  type="button"
                  aria-label="レシピの操作メニュー"
                  aria-expanded={openMenuId === recipe.id}
                  onClick={(event) => {
                    event.stopPropagation();

                    setOpenMenuId((current) =>
                      current === recipe.id ? null : recipe.id
                    );
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-gray-700 backdrop-blur-sm transition hover:bg-gray-200"
                >
                  <Image
                    src="/icon_popover.png"
                    alt="メニューアイコン"
                    width={20}
                    height={20}
                  />
                </button>

                {openMenuId === recipe.id && (
                  <div className="absolute right-0 top-11 w-36 overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-xl">
                    <Link
                      href={`/recipe/edit/${recipe.id}`}
                      onClick={() => setOpenMenuId(null)}
                      className="flex items-center gap-1.5 block px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
                    >
                      <Image
                        src="/icon_recipe_edit.png"
                        alt="編集アイコン"
                        width={20}
                        height={20}
                        className="mr-1 inline-block"
                      />
                      <p>編集</p>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null);
                        setRecipeToDelete(recipe);
                      }}
                      className="flex items-center gap-1.5 block w-full px-4 py-3 text-left text-sm font-medium text-red-500 transition hover:bg-red-50"
                    >
                      <Image
                        src="/icon_delete.png"
                        alt="削除アイコン"
                        width={20}
                        height={20}
                        className="mr-1 inline-block [filter:brightness(0)_saturate(100%)_invert(37%)_sepia(93%)_saturate(2571%)_hue-rotate(338deg)_brightness(96%)_contrast(96%)]"
                      />
                      <p>削除</p>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {error && (
        <p className="mt-5 text-center text-sm text-red-500">
          {error}
        </p>
      )}

      {hasMore && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loading}
            className="rounded-full border border-gray-300 px-8 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "読み込み中..." : "もっと見る"}
          </button>
        </div>
      )}

      {/* 削除確認モーダル */}
      {recipeToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
          >
            <h2
              id="delete-dialog-title"
              className="text-lg font-bold text-gray-800"
            >
              レシピを削除しますか？
            </h2>

            <p className="mt-3 text-sm leading-6 text-gray-600">
              「{recipeToDelete.title}」を削除します。
              <br />
              この操作は取り消せません。
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setRecipeToDelete(null)}
                disabled={deleting}
                className="flex-1 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 disabled:opacity-50"
              >
                いいえ
              </button>

              <button
                type="button"
                onClick={deleteRecipe}
                disabled={deleting}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? "削除中..." : "はい"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
