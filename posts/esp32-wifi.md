前两天想给 ESP32 加个网页，手机连上来就能看温度。代码写完，串口一直打印连接超时。试了两个晚上。

## 先怀疑自己

第一版是这样写的：

```
#include <WiFi.h>

void setup() {
  Serial.begin(115200);
  WiFi.begin("我的WiFi", "12345678");

  int i = 0;
  while (WiFi.status() != WL_CONNECTED && i < 20) {
    delay(500);
    Serial.print(".");
    i++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("连不上");
  }
}

void loop() {}
```

编译过了，烧进去也正常。串口一直打点，二十个点打完，打印“连不上”。

我先把密码重新抄了一遍。没用。又换了一块板子。还是不行。

## 再怀疑库

网上有人说要拆成两段，先 `WiFi.mode(WIFI_STA)` 再 `WiFi.begin`。我加上了，不行。还有人说改 DNS、改静态 IP、关掉省电模式。我一个个试，串口打印越来越长，结果没变。

## 真正的原因

我把手机连到同一个 WiFi 上看信号，才发现 SSID 后面跟着 5G 两个字。

家里路由器开了双频合一，同时还广播一个只跑 5GHz 的名字。ESP32 只认 2.4GHz，这个网络它根本看不见。换成 2.4G 那个 SSID，一秒就连上了。

两个晚上花在一个频段上。改代码之前，我应该先确认板子能不能看见这个网络。

## 顺手记下两条

- ESP32 只支持 2.4GHz，5G 频段连不上。配网络的时候先想到这一条。
- 串口里加一句 `WiFi.printDiag(Serial)`，能看到它扫到了哪些网络，比我这二十个点有用得多。
