'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LogoutButton() {
  const router = useRouter()
  const [errorMessage, setErrorMessage] = useState('')

  const handleLogout = async () => {
    const supabase = createClient()

    setErrorMessage('')

    const { error } = await supabase.auth.signOut()

    if (error) {
      console.error(error)
      setErrorMessage('ログアウトに失敗しました。もう一度お試しください。')
      return
    }

    router.replace('/login')
    router.refresh()
  }

  return (
    <>
      <button onClick={handleLogout}>
        ログアウト
      </button>

      {errorMessage && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {errorMessage}
        </p>
      )}
    </>
  )
}