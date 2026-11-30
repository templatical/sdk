import type en from "./en";

const tr: typeof en = {
  templates: {
    unsupported: "{feature}, {unsupported} içinde çalışmaz.",
    partial: "{feature}, {partial} içinde yalnızca kısmen çalışır.",
    mixed:
      "{feature}, {unsupported} içinde çalışmaz ve {partial} içinde yalnızca kısmen çalışır.",
  },
  more: "{n} tane daha",
  features: {
    "css-display-flex": {
      feature: "Flex düzeni ({excerpt})",
      suggestion: "İçeriği sütunlu bir bölüm veya tablo ile yerleştirin.",
    },
    "css-display-grid": {
      feature: "Grid düzeni ({excerpt})",
      suggestion: "İçeriği sütunlu bir bölüm veya tablo ile yerleştirin.",
    },
    "css-position": {
      feature: "position: {value}",
      suggestion:
        "Konumlandırmayı kaldırın ve içeriği sütunlu bir bölüm veya tablo ile yerleştirin.",
    },
    "css-variables": {
      feature: "CSS değişkeni (var(--…))",
      suggestion: "var(--…) yerine değeri doğrudan yazın.",
    },
    "css-at-import": {
      feature: "@import kuralı",
      suggestion: "Kuralları doğrudan style özniteliklerine yazın.",
    },
    "html-link": {
      feature: 'Harici stil sayfası (<link rel="stylesheet">)',
      suggestion: "Stilleri doğrudan style özniteliklerine yazın.",
    },
    "html-style": {
      feature: "E-posta gövdesindeki <style> öğesi",
      suggestion: "Kuralları doğrudan style özniteliklerine yazın.",
    },
    "html-svg": {
      feature: "Satır içi <svg> öğesi",
      suggestion: "Bunun yerine PNG veya JPEG görseli kullanın.",
    },
    "html-form": {
      feature: "Form (<form>, <input>, <select> veya <textarea>)",
      suggestion: "Web sayfasındaki bir forma bağlantı verin.",
    },
    "html-object": {
      feature: "<object> öğesi",
      suggestion: "İçeriğe bağlantı veren bir görsel kullanın.",
    },
    "html-video": {
      feature: "<video> öğesi",
      suggestion: "Bağlantılı küçük resim gösteren Video bloğunu kullanın.",
    },
    "html-audio": {
      feature: "<audio> öğesi",
      suggestion: "Ses dosyasına veya oynatıldığı sayfaya bağlantı verin.",
    },
    "css-width": {
      feature: "<{tag}> öğesinde width",
      suggestion:
        "Genişliği tablo hücresinde ayarlayın veya görsellerde width özniteliğini kullanın.",
    },
    "css-max-width": {
      feature: "<{tag}> öğesinde max-width",
      suggestion: "max-width değerini bir tabloda ayarlayın.",
    },
    "css-float": {
      feature: "float bildirimi ({excerpt}, kaynak: {tag})",
      suggestion: "Tablo veya görselde align ya da sütunlu bir bölüm kullanın.",
    },
    "css-background-image": {
      feature: "Yedek rengi olmayan arka plan görseli",
      suggestion:
        "Metnin okunabilmesi için background-color (veya bgcolor) ekleyin.",
    },
    "image-base64": {
      feature: "Base64 görseli ({excerpt})",
      suggestion: "Görseli yükleyin ve URL'sini kullanın.",
    },
  },
  hand: {
    "compat.html-script": {
      message:
        "E-posta istemcileri JavaScript çalıştırmaz; bu nedenle <script> öğesi etkisizdir.",
      suggestion: "<script> öğesini kaldırın.",
    },
    "compat.html-iframe": {
      message:
        "Çoğu e-posta istemcisi <iframe> öğelerini engeller; bu içerik görünmez.",
      suggestion: "Örneğin bir görselle içeriğe bağlantı verin.",
    },
    "compat.gmail-clipping": {
      message:
        "Bu e-postanın HTML boyutu: {size} KB. Gmail yaklaşık 102 KB üzerindeki iletileri kırpar ve kalanını yalnızca tıklamadan sonra gösterir; gönderim hizmetleri ölçümden önce izleme bağlantıları ekler.",
      suggestion:
        "Boyutu {max} KB altına indirin: içeriği kısaltın, uzun bölümleri web sayfasına taşıyın veya Base64 görsellerini barındırılan görsellerle değiştirin.",
    },
  },
};

export default tr;
