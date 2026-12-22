import React from "react";
import {Image,View} from "react-native";
export const companions = require("../scripts/art/siege/siege-companions.png");
export function SiegeMachine({scale}:{scale:number}){
 const k=scale*5.4/69;
 return <View style={{width:k*127,height:k*69,overflow:"hidden"}}>
  <Image source={companions} resizeMode="stretch" style={[{width:128*k,height:120*k},{imageRendering:"pixelated"} as object]}/>
 </View>;
}
