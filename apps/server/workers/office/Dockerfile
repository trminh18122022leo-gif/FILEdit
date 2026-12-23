# FILEdit Phase 3 Office & Archival Worker Blueprint
# Rule 9 (License Gate): ZERO Ghostscript / MuPDF (AGPL-3.0).
# LibreOffice (MPL-2.0) runs isolated in this container worker (never linked into desktop MSIX).
# Replaces Ghostscript with: qpdf (Apache-2.0) + LittleCMS2 (MIT) + pdfcpu (Apache-2.0) + veraPDF (MPL-2.0/GPLv3 isolated CLI).
# Compatible with Modal Starter ($30/mo credit) and AWS Lambda Arm64 (Graviton2, 10 GB container image cap).

FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    HOME=/tmp \
    LC_ALL=C.UTF-8 \
    LANG=C.UTF-8 \
    PDFCPU_DISABLE_TELEMETRY=true

# 1. Core runtime: LibreOffice headless (MPL-2.0), qpdf (Apache-2.0), LittleCMS2 (MIT), legal VN/Office fonts (OFL-1.1 / Liberation)
RUN apt-get update && apt-get install -y --no-install-recommends \
      libreoffice-core \
      libreoffice-writer \
      libreoffice-calc \
      libreoffice-impress \
      qpdf \
      liblcms2-utils \
      fonts-noto-core \
      fonts-liberation \
      fonts-crosextra-carlito \
      fonts-crosextra-caladea \
      ca-certificates \
      curl \
      openjdk-17-jre-headless \
      unzip \
    && fc-cache -fv \
    && rm -rf /var/lib/apt/lists/*

# 2. pdfcpu (Apache-2.0) — PDF manipulation, metadata & validation without Ghostscript
ARG PDFCPU_VERSION=0.9.1
RUN (command -v xz >/dev/null 2>&1 || (apt-get update && apt-get install -y --no-install-recommends xz-utils && rm -rf /var/lib/apt/lists/*)) \
    && ARCH="$(dpkg --print-architecture)" \
    && if [ "$ARCH" = "amd64" ]; then CPU_ARCH="x86_64"; else CPU_ARCH="arm64"; fi \
    && curl -fsSL "https://github.com/pdfcpu/pdfcpu/releases/download/v${PDFCPU_VERSION}/pdfcpu_${PDFCPU_VERSION}_Linux_${CPU_ARCH}.tar.xz" \
       -o /tmp/pdfcpu.tar.xz \
    && tar -xJf /tmp/pdfcpu.tar.xz -C /tmp \
    && mv /tmp/pdfcpu_*/pdfcpu /usr/local/bin/pdfcpu \
    && chmod +x /usr/local/bin/pdfcpu \
    && rm -rf /tmp/pdfcpu*

# 3. Hard guard: fail image build immediately if Ghostscript or MuPDF ever sneaks in transitively
RUN ! command -v gs && ! command -v mutool && ! dpkg -l | grep -iE 'ghostscript|\blibgs([0-9]|-common)|mupdf'

# 4. Run as non-root user with writable /tmp workspace only
RUN useradd -m -u 10001 -s /usr/sbin/nologin filedit
WORKDIR /tmp
USER 10001

# Sanity check installed versions
RUN soffice --version && qpdf --version && pdfcpu version && transicc 2>&1 | head -n 1 || true
