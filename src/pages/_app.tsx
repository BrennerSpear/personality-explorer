import type { AppType } from "next/app"
import { Geist } from "next/font/google"
import { DeepgramContextProvider } from "~/context/DeepgramContextProvider"
import { MicrophoneContextProvider } from "~/context/MicrophoneContextProvider"
import { ThemeProvider } from "~/context/ThemeProvider"
import { api } from "~/utils/api"

import "~/styles/globals.css"

const geist = Geist({
  subsets: ["latin"],
})

const MyApp: AppType = ({ Component, pageProps }) => {
  return (
    <div className={geist.className}>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
        <DeepgramContextProvider>
          <MicrophoneContextProvider>
            <Component {...pageProps} />
          </MicrophoneContextProvider>
        </DeepgramContextProvider>
      </ThemeProvider>
    </div>
  )
}

export default api.withTRPC(MyApp)
