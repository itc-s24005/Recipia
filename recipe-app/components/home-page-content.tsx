'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { PopularRecipesSection } from './PopularRecipesCarousel'

type Profile = {
  name: string
  avatar_url: string | null
}

type Recipe = {
  id: number
  user_id: string
  title: string
  description: string
  image_url: string
  created_at: string
  profiles: Profile | null
  allergens: string[]
}

type PopularRecipe = {
  id: number
  title: string
  image_url: string
  created_at: string
  like_count: number
  profiles: Profile | null
}

type QuickRecipe = {
  id: number
  title: string
  image_url: string
  cooking_time: number
  created_at: string
}

type Props = {
  userName: string
  userId: string
}

export default function HomePageContent({ userName, userId }: Props) {
  const [followingIds, setFollowingIds] = useState<string[]>([])
  const [isFollowingLoading, setIsFollowingLoading] = useState(true)
  const [recipes, setRecipes] = useState<Recipe[]>([])
  const [isRecipeLoading, setIsRecipeLoading] = useState(false)
  const [hasMore, setHasMore] = useState(true)

  const [popularRecipes, setPopularRecipes] = useState<PopularRecipe[]>([])
  const [isPopularLoading, setIsPopularLoading] = useState(true)
  const [quickRecipes, setQuickRecipes] = useState<QuickRecipe[]>([])
  const [isQuickLoading, setIsQuickLoading] = useState(true)

  const DISPLAY_COUNT = 6

  // レシピごとの対応アレルギー食品を取得
  const addAllergensToRecipes = async (recipeList: Recipe[]) => {
    if (recipeList.length === 0) return recipeList

    const supabase = createClient()
    const recipeIds = recipeList.map((recipe) => recipe.id)

    const { data, error } = await supabase
      .from('recipe_allergens')
      .select('recipe_id, allergens(name)')
      .in('recipe_id', recipeIds)

    if (error) {
      console.error('アレルギー食品取得エラー:', error)
      return recipeList.map((recipe) => ({ ...recipe, allergens: [] }))
    }

    type RecipeAllergenRow = {
      recipe_id: number
      allergens: { name: string } | null
    }

    const allergenMap = new Map<number, string[]>()
    ;((data ?? []) as unknown as RecipeAllergenRow[]).forEach((row) => {
      if (!row.allergens) return
      const current = allergenMap.get(row.recipe_id) ?? []
      if (!current.includes(row.allergens.name)) current.push(row.allergens.name)
      allergenMap.set(row.recipe_id, current)
    })

    return recipeList.map((recipe) => ({
      ...recipe,
      allergens: allergenMap.get(recipe.id) ?? [],
    }))
  }

  // 直近1週間のいいね数を集計して人気レシピを取得
  useEffect(() => {
    let isMounted = true

    const fetchPopularRecipes = async () => {
      setIsPopularLoading(true)

      try {
        const supabase = createClient()
        const oneWeekAgo = new Date(
          Date.now() - 7 * 24 * 60 * 60 * 1000
        ).toISOString()

        const { data: likeData, error: likeError } = await supabase
          .from('likes')
          .select('recipe_id')
          .gte('created_at', oneWeekAgo)

        if (likeError) {
          console.error('人気レシピのいいね取得エラー:', likeError)
          return
        }

        const likeCountMap = new Map<number, number>()
        ;(likeData ?? []).forEach((like) => {
          likeCountMap.set(
            like.recipe_id,
            (likeCountMap.get(like.recipe_id) ?? 0) + 1
          )
        })

        const recipeIds = Array.from(likeCountMap.keys())
        if (recipeIds.length === 0) {
          if (isMounted) setPopularRecipes([])
          return
        }

        const { data: recipeData, error: recipeError } = await supabase
          .from('recipes')
          .select(`
            id,
            title,
            image_url,
            created_at,
            profiles!recipes_user_id_fkey (
              name,
              avatar_url
            )
          `)
          .in('id', recipeIds)

        if (recipeError) {
          console.error('人気レシピ取得エラー:', recipeError)
          return
        }

        const rankedRecipes = (recipeData ?? [])
          .map((recipe) => ({
            ...(recipe as unknown as Omit<PopularRecipe, 'like_count'>),
            like_count: likeCountMap.get(recipe.id) ?? 0,
          }))
          .sort((a, b) => {
            if (b.like_count !== a.like_count) {
              return b.like_count - a.like_count
            }
            const dateDifference =
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime()
            return dateDifference !== 0 ? dateDifference : b.id - a.id
          })
          .slice(0, DISPLAY_COUNT)

        if (isMounted) setPopularRecipes(rankedRecipes)
      } catch (error) {
        console.error('人気レシピ取得エラー:', error)
      } finally {
        if (isMounted) setIsPopularLoading(false)
      }
    }

    fetchPopularRecipes()
    return () => { isMounted = false }
  }, [])

  // 調理時間20分以下のレシピを新しい順に取得（自分のレシピは除外）
  useEffect(() => {
    let isMounted = true

    const fetchQuickRecipes = async () => {
      setIsQuickLoading(true)

      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from('recipes')
          .select('id, title, image_url, cooking_time, created_at')
          .neq('user_id', userId)
          .not('cooking_time', 'is', null)
          .lte('cooking_time', 20)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(DISPLAY_COUNT)

        if (error) {
          console.error('時短レシピ取得エラー:', error)
          return
        }

        if (isMounted) setQuickRecipes((data ?? []) as QuickRecipe[])
      } catch (error) {
        console.error('時短レシピ取得エラー:', error)
      } finally {
        if (isMounted) setIsQuickLoading(false)
      }
    }

    fetchQuickRecipes()
    return () => { isMounted = false }
  }, [userId])

  // Supabaseからフォロー中ユーザーを取得
  useEffect(() => {
    const fetchFollowing = async () => {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', userId)

      if (error) {
        console.error('フォロー情報取得エラー:', error)
        setIsFollowingLoading(false)
        return
      }

      setFollowingIds((data ?? []).map((follow) => follow.following_id))
      setIsFollowingLoading(false)
    }

    fetchFollowing()
  }, [userId])

  // フォロー中ユーザーのレシピを取得
  useEffect(() => {
    const fetchRecipes = async () => {
      if (followingIds.length === 0) {
        setRecipes([])
        setHasMore(false)
        return
      }

      setIsRecipeLoading(true)
      const supabase = createClient()
      const { data, error } = await supabase
        .from('recipes')
        .select(`
          id,
          user_id,
          title,
          description,
          image_url,
          created_at,
          profiles!recipes_user_id_fkey (
            name,
            avatar_url
          )
        `)
        .in('user_id', followingIds)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(0, DISPLAY_COUNT)

      if (error) {
        console.error('レシピ取得エラー:', error)
        setIsRecipeLoading(false)
        return
      }

      const fetchedRecipes = (data ?? []) as unknown as Recipe[]
      const recipesWithAllergens = await addAllergensToRecipes(fetchedRecipes)
      setRecipes(recipesWithAllergens.slice(0, DISPLAY_COUNT))
      setHasMore(fetchedRecipes.length > DISPLAY_COUNT)
      setIsRecipeLoading(false)
    }

    if (!isFollowingLoading) fetchRecipes()
  }, [followingIds, isFollowingLoading])

  // 追加のレシピを取得
  const handleLoadMore = async () => {
    if (isRecipeLoading || !hasMore) return
    setIsRecipeLoading(true)

    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('recipes')
        .select(`
          id,
          user_id,
          title,
          description,
          image_url,
          created_at,
          profiles!recipes_user_id_fkey (
            name,
            avatar_url
          )
        `)
        .in('user_id', followingIds)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(recipes.length, recipes.length + DISPLAY_COUNT)

      if (error) {
        console.error('追加レシピ取得エラー:', error)
        return
      }

      const newRecipes = (data ?? []) as unknown as Recipe[]
      const recipesWithAllergens = await addAllergensToRecipes(newRecipes)
      setRecipes((current) => [
        ...current,
        ...recipesWithAllergens.slice(0, DISPLAY_COUNT),
      ])
      setHasMore(newRecipes.length > DISPLAY_COUNT)
    } finally {
      setIsRecipeLoading(false)
    }
  }

  return (
    <main className="min-h-screen bg-[#f8f8f5] pt-26 text-gray-800">
      <div className="mx-auto max-w-6xl px-6 py-8">

        {/* 今人気のレシピ */}
        <PopularRecipesSection
          popularRecipes={popularRecipes}
          isPopularLoading={isPopularLoading}
        />

        {/* 時短レシピ */}
        <section className="mb-12">
          <h2 className="mb-1 text-2xl font-bold">クイックレシピ</h2>
          <p className='mb-6 text-sm font-light text-gray-600'>短時間で作れる最新のレシピ</p>

          {isQuickLoading ? (
            <div className="flex min-h-[180px] items-center justify-center">
              <p className="text-sm text-gray-500">読み込み中...</p>
            </div>
          ) : quickRecipes.length === 0 ? (
            <div className="flex min-h-[120px] items-center justify-center rounded-xl bg-white">
              <p className="text-sm text-gray-500">
                調理時間20分以下のレシピはありません。
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {quickRecipes.map((recipe) => (
                <Link
                  key={recipe.id}
                  href={`/recipe/${recipe.id}`}
                  className="group relative block aspect-[16/10] overflow-hidden rounded-xl bg-gray-200 shadow-sm"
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
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                  <div className="flex items-center justify-center absolute right-3 top-3 rounded-full bg-[#fff]/70 px-2 py-1.5 font-bold text-black shadow-lg">
                    <img
                      src="/icon_clock.png"
                      alt="時計アイコン"
                      className="mr-1 inline h-5 w-5"
                    />
                    <div>
                    <span className="text-lg">{recipe.cooking_time}</span>
                    <span className="ml-0.5 text-[12px]">分</span>
                    </div>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <h3 className="truncate text-lg font-bold text-white drop-shadow" title={recipe.title}>
                      {recipe.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* フォロー中ユーザーの最新レシピ */}
        <section>
          <h2 className="mb-6 text-2xl font-bold">
            フォローユーザーの最新レシピ
          </h2>

          {isFollowingLoading || (isRecipeLoading && recipes.length === 0) ? (
            <div className="flex min-h-[300px] items-center justify-center">
              <p>レシピを読み込み中...</p>
            </div>
          ) : followingIds.length === 0 ? (
            <div className="flex min-h-[380px] items-center justify-center">
              <p className="text-center text-lg font-bold text-gray-800">
                ユーザーをフォローすると、ここに新しいレシピが表示されます
              </p>
            </div>
          ) : recipes.length === 0 ? (
            <div className="flex min-h-[300px] items-center justify-center">
              <p className="text-center text-lg font-bold text-gray-800">
                フォロー中のユーザーのレシピはありません。
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                {recipes.map((recipe) => (
                  <Link
                    key={recipe.id}
                    href={`/recipe/${recipe.id}`}
                    className="h-[415px] overflow-hidden rounded-xl bg-white shadow-sm transition hover:bg-gray-100"
                  >
                    <div className="h-[195px] bg-gray-200">
                      {recipe.image_url ? (
                        <img src={recipe.image_url} alt={recipe.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-gray-500">
                          レシピ画像
                        </div>
                      )}
                    </div>

                    <div className="flex h-[220px] flex-col p-3">
                      <p className="truncate text-[20px] font-bold text-gray-800">
                        {recipe.title}
                      </p>

                      <div className="mt-3">
                        <div className="flex flex-wrap gap-1.5">
                          {recipe.allergens.length > 0 ? (
                            recipe.allergens.map((allergen) => (
                              <span
                                key={`${recipe.id}-${allergen}`}
                                className="rounded-full bg-green-50 px-1.5 py-1 text-xs text-green-700"
                              >
                                {allergen}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-gray-400">登録なし</span>
                          )}
                        </div>
                      </div>

                      <div className="mt-auto">
                        <div className="mt-1 flex items-center justify-between">
                          <div className="mt-1 flex items-center gap-2">
                            {recipe.profiles?.avatar_url ? (
                              <img
                                src={recipe.profiles.avatar_url}
                                alt="ユーザーアイコン"
                                className="h-7 w-7 rounded-full object-cover"
                              />
                            ) : (
                              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-200">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 text-gray-500">
                                  <path fillRule="evenodd" d="M12 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM3 21a9 9 0 1 1 18 0H3Z" clipRule="evenodd" />
                                </svg>
                              </div>
                            )}
                            <span className="text-sm text-gray-500">
                              {recipe.profiles?.name ?? 'ユーザー'}
                            </span>
                          </div>
                          <p className="mt-2 text-sm text-gray-500">
                            {recipe.created_at && new Date(recipe.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {hasMore && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={isRecipeLoading}
                    className="rounded-full border border-gray-300 px-8 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRecipeLoading ? '読み込み中...' : 'もっとみる'}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  )
}
