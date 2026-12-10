'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Image from 'next/image'

// スライダーに表示するレシピ画像（publicフォルダ内の画像パスや外部URLに変更してください）
const RECIPE_IMAGES = [
  { src: '/login_photo1.png', alt: '切っている' },
  { src: '/login_photo2.png', alt: '味噌汁' },
  { src: '/login_photo3.png', alt: 'クッキーを焼く' },
  { src: '/login_photo4.png', alt: 'みんなで料理' },
  { src: '/login_photo5.png', alt: '揚げ物' },
]

const RECIPE_IMAGES2 = [
  { src: '/login_photo6.png', alt: 'カレーライス' },
  { src: '/login_photo7.png', alt: 'エビチャーハン' },
  { src: '/login_photo8.png', alt: 'ケーキ' },
  { src: '/login_photo9.png', alt: '炊き込みご飯' },
  { src: '/login_photo10.png', alt: 'サラダ' },
]

export default function LoginPage() {
  useEffect(() => {
    document.title = 'ログイン - Recipia'
  }, [])

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleGoogleLogin = async () => {
    setLoading(true)
    setError('')

    const supabase = createClient()

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/`,
      },
    })

    if (error) {
      setError('ログインに失敗しました。もう一度お試しください。')
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen overflow-x-hidden">
      {/* インフィニット・マーキー用のキーフレーム定義 */}
      <style>{`
        @keyframes marquee-scroll {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
      `}</style>

      <div className="flex h-[720px]">
        <div className="min-w-[700px] px-[40px] py-[30px]">
          <Image
            src="/logo.png"
            alt="Recipiaのロゴ"
            width={150}
            height={50}
            priority
            className="mb-[120px]"
          />
          <p className="mb-[25px] text-[50px]">
            <span className="font-bold text-[#669E53]">おいしい</span>と
            <span className="font-bold text-[#669E53]">やさしい</span>
            <br />
            を共有しよう。
          </p>

          <p className="mb-[100px] text-[#3f3f3f]">
            Recipiaは、アレルギーに配慮したレシピ投稿プラットフォームです。
          </p>

          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className={`flex w-full items-center justify-center rounded-[25px] border border-[#ddd] bg-white p-[5px] text-[15px] ${
              loading ? 'cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <Image
              src="/google-icon.png"
              alt="Google"
              width={35}
              height={35}
              className="mr-2 align-middle"
            />
            {loading ? 'ログイン中...' : 'Googleでログイン'}
          </button>

          {error && <p className="mt-4 text-[red]">{error}</p>}
        </div>

        {/* この下にインフィニット・マーキー／シームレススライダーを表示 */}
        <div className="relative flex-1 overflow-hidden">
          <div className="w-full overflow-hidden">
            <div className="flex w-max animate-[marquee-scroll_30s_linear_infinite]">
              {/* 途切れずにループさせるため同じ配列を2回展開 */}
              {[...RECIPE_IMAGES, ...RECIPE_IMAGES].map((img, index) => (
                <img
                  key={index}
                  src={img.src}
                  alt={img.alt}
                  className="block h-[360px] w-[400px] shrink-0 object-cover"
                />
              ))}
            </div>
          </div>

          <div className="w-full overflow-hidden">
            <div className="flex w-max animate-[marquee-scroll_30s_linear_infinite] [animation-direction:reverse]">
              {/* 途切れずにループさせるため同じ配列を2回展開 */}
              {[...RECIPE_IMAGES2, ...RECIPE_IMAGES2].map((img, index) => (
                <img
                  key={index}
                  src={img.src}
                  alt={img.alt}
                  className="block h-[360px] w-[400px] shrink-0 object-cover"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}