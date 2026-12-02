
'use client'

import { useState } from 'react'
import LikeButton from '@/components/LikeButton'
import FavoriteButton from '@/components/FavoriteButton'

type Props = {
  recipeId: number
  recipeUserId: string
}

export default function RecipeActionButtons({
  recipeId,
  recipeUserId,
}: Props) {
  const [activeError, setActiveError] = useState<
    'favorite' | 'like' | null
  >(null)

  const [errorMessage, setErrorMessage] = useState('')

  // エラーを表示する関数
  const showButtonError = (
    type: 'favorite' | 'like',
    message: string
  ) => {
    setActiveError(type)
    setErrorMessage(message)
  }

  // エラーを消す関数
  const clearButtonError = () => {
    setActiveError(null)
    setErrorMessage('')
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <FavoriteButton
          recipeId={recipeId}
          recipeUserId={recipeUserId}
          showButtonError={showButtonError}
          clearButtonError={clearButtonError}
        />

        <LikeButton
          recipeId={recipeId}
          recipeUserId={recipeUserId}
          showButtonError={showButtonError}
          clearButtonError={clearButtonError}
        />
      </div>

      {activeError && errorMessage && (
        <p
          role="alert"
          className="absolute right-0 top-full z-50 mt-2
            w-[240px] max-w-[calc(100vw-32px)]
            whitespace-normal break-words
            rounded-md bg-white px-2 py-1
            text-left text-sm text-red-600 shadow-md"
        >
          {errorMessage}
        </p>
      )}
    </div>
  )
}
