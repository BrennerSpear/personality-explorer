import type { AppType } from "next/app"
import { Geist } from "next/font/google"
import { DeepgramContextProvider } from "~/context/DeepgramContextProvider"
import { MicrophoneContextProvider } from "~/context/MicrophoneContextProvider"
import { api } from "~/utils/api"

import "~/styles/globals.css"

const geist = Geist({
  subsets: ["latin"],
})

const MyApp: AppType = ({ Component, pageProps }) => {
  return (
    <div className={geist.className}>
      <DeepgramContextProvider>
        <MicrophoneContextProvider>
          <Component {...pageProps} />
        </MicrophoneContextProvider>
      </DeepgramContextProvider>
    </div>
  )
}

export default api.withTRPC(MyApp)
