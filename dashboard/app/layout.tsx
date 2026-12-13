import type {Metadata} from "next";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
export const metadata:Metadata={title:"Kafka - TitanStream",description:"Follow a message through a Java NIO broker and inspect its partition, wire frames and storage guarantees.",icons:{icon:"/mark.svg"}};
export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="en"><body>{children}</body></html>;
}
