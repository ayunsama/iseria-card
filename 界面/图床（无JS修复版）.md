<div class="location-card" data-location="$1">
  <div class="loc-image">
    <div class="loc-name-overlay">$1</div>
  </div>
</div>
<style>
.location-card {
  max-width: 600px;
  margin: 16px auto;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 4px 15px rgba(0,0,0,.3);
  border: 1px solid rgba(255,255,255,.1);
  background: #1a1a1a;
}
.location-card .loc-image {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background-color: #2a2a2a;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  transition: transform .5s ease;
}
.location-card .loc-image:hover {
  transform: scale(1.03);
}
.location-card .loc-name-overlay {
  position: absolute;
  box-sizing: border-box;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 20px 16px 12px;
  background: linear-gradient(to top, rgba(0,0,0,.85), rgba(0,0,0,0));
  color: #fff;
  font-size: 1.2em;
  font-weight: bold;
  text-shadow: 1px 1px 3px rgba(0,0,0,.8);
}
.location-card[data-location="铁锚营"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971046280_铁锚营.png");}
.location-card[data-location="蓝光谷"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971046658_蓝光谷.png");}
.location-card[data-location="沉木城"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971047440_沉木城.png");}
.location-card[data-location="裂隙之门"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971055844_裂隙之门.png");}
.location-card[data-location="朽龙巢"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971065007_朽龙巢.png");}
.location-card[data-location="格洛斯特"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971063637_格洛斯特.png");}
.location-card[data-location="白崖修道院"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971067655_白崖修道院.png");}
.location-card[data-location="魔王巢穴"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971065822_魔王巢穴.png");}
.location-card[data-location="蚀骨域"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971070428_蚀骨域.png");}
.location-card[data-location="深层·黯渊"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971079387_深层·黯渊.png");}
.location-card[data-location="外缘·潮息带"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971077195_外缘·潮息带.png");}
.location-card[data-location="坎特伯里"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971072813_坎特伯里.png");}
.location-card[data-location="艾森格拉德"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971074760_奥尔德南帝国.png");}
.location-card[data-location="星辉王廷·艾尔希安"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971076609_星辉王廷·艾尔希安.png");}
.location-card[data-location="赤岩城"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971086458_赤岩城·.png");}
.location-card[data-location="希索拉之巢"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971084622_希索拉之巢.png");}
.location-card[data-location="新梅萨利亚"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971086289_新梅萨利亚.png");}
.location-card[data-location="泥心城"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971090267_泥心城.png");}
.location-card[data-location="冒险者公会"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971091476_冒险者公会.png");}
.location-card[data-location="风牙镇"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971125637_风牙镇.png");}
.location-card[data-location="乌尔加特"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971121809_乌尔加特汗营.png");}
.location-card[data-location="梅利萨特"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971129625_卡兰蒂亚城邦.png");}
.location-card[data-location="寒铁镇"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971106643_尼弗海姆.png");}
.location-card[data-location="深渊王庭"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971107391_深渊王庭.png");}
.location-card[data-location="铁心城"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971114204_多尔海姆.png");}
.location-card[data-location="珊瑚市"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971107954_珊瑚市.png");}
.location-card[data-location="阿尔卡纳"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971122183_阿尔卡纳.png");}
.location-card[data-location="艾瑟尔"] .loc-image {background-image:url("https://zora404.dpdns.org/file/1783971046157_艾瑟尔.png");}
</style>