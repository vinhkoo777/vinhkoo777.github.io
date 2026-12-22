---
title: "Holmes 2025 #2 - The Watchman's Residue"
description: "Lần theo phiên chat với MSP-HELPDESK-AI và dấu vết trên máy Cogwork Central qua Wireshark, log TeamViewer với các artifact Windows."
date: 2026-12-22 00:00:00 +0700
lang: vi-VN
categories: [Hack The Box, DFIR]
tags: [holmes-2025, windows, rmm, credential-access, exfiltration]
author: koga
toc: true
comments: false
---

## 1. What was the IP address of the decommissioned machine used by the attacker to start a chat session with MSP-HELPDESK-AI?

Tui vô **Wireshark > Statistics > Conversations > IPv4**, rồi đối chiếu IP nguồn với các request HTTP gửi tới `msp-helpdesk-ai`.

![Các cặp địa chỉ IPv4 trong Wireshark Conversations](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-01-dia-chi-ip-phien-chat.png){: width="1000" }

**Answer:** `10.0.69.45`

## 2. What was the hostname of the decommissioned machine?

Tui filter `nbns` trong Wireshark rồi coi tên máy ở cột `Info` của gói 907–909.

![Ba truy vấn NBNS từ 10.0.69.45 có tên WATSON-ALPHA-2](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-02-truy-van-netbios-ten-may.png){: width="1000" }

**Answer:** `WATSON-ALPHA-2`

## 3. What was the first message the attacker sent to the AI chatbot?

Tui filter `ip.addr == 10.0.69.45 && http.request.method == "POST"`, chọn request đầu tiên tới `/api/messages/send` rồi **Follow HTTP Stream** để đọc `content`.

![Các request POST gửi tin nhắn tới chatbot](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-03-cac-yeu-cau-chat-http.png){: width="1000" }

![Nội dung tin nhắn đầu tiên trong HTTP stream](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-03-cau-04-noi-dung-phien-chat.png){: width="1000" }

**Answer:** `Hello Old Friend`

## 4. When did the attacker's prompt injection attack make MSP-HELPDESK-AI leak remote management tool info?

Tui coi `timestamp` của tin nhắn đầu tiên bên `Bot` trả về thông tin RMM trong HTTP stream.

![Lịch sử trao đổi giữa User và Bot về công cụ quản trị từ xa](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-04-cau-05-lo-thong-tin-rmm.png){: width="1000" }

**Answer:** `2025-08-19 12:02:06`

## 5. What is the Remote management tool Device ID and password?

Tui lấy Device ID với password trong cùng phản hồi ở câu 4.

![Phản hồi của chatbot làm lộ thông tin TeamViewer](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-05-device-id-va-mat-khau-rmm.png){: width="1000" }

**Answer:** `565963039:CogWork_Central_97&65`

## 6. What was the last message the attacker sent to MSP-HELPDESK-AI?

Tui mở `tcp.stream eq 70` trong Wireshark rồi coi tin cuối của `User`.

![Đoạn chat cuối với lời nhắn JM WILL BE BACK](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-06-tin-nhan-cuoi.png){: width="1000" }

**Answer:** `JM WILL BE BACK`

## 7. When did the attacker remotely access Cogwork Central Workstation?

{: #phien-remote }

Tui mở `Connections_incoming.txt` của TeamViewer rồi coi giờ bắt đầu ở dòng `RemoteControl` ngày 20/08.

![Ba phiên TeamViewer với thời điểm bắt đầu và kết thúc](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-07-cau-08-cau-18-phien-rmm.png){: width="1000" }

**Answer:** `2025-08-20 09:58:25`

## 8. What was the RMM Account name used by the attacker?

Tui coi tên tài khoản cạnh ID `514162531` trong [ảnh câu 7](#phien-remote). JM quay lại thiệt =))))

**Answer:** `James Moriarty`

## 9. What was the machine's internal IP address from which the attacker connected?

Tui tìm `UDPv4: punch received` trong `TeamViewer15_Logfile.log`. Dòng `connected to` bên dưới lại ghi ID `545021772`, khác ID ở câu 7 nên ảnh này chưa đủ để xác nhận đúng phiên.

![Địa chỉ UDP và dòng connected to trong log TeamViewer](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-09-dia-chi-ip-noi-bo.png){: width="1000" }

**Answer:** `192.168.69.213`

## 10. The attacker brought some tools to the compromised workstation to achieve its objectives. Under which path were these tools staged?

Tui tìm `Write file` trong log TeamViewer rồi coi đường dẫn chung của mấy tool tải về.

![Các file TeamViewer ghi vào thư mục safe](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-10-duong-dan-va-cong-cu-duoc-tai.png){: width="1000" }

**Answer:** `C:\Windows\temp\safe\`

## 11. The attacker staged a browser credential harvesting tool on the compromised system. How long did this tool run before it was terminated? (Provide your answer in milliseconds, rounded to the nearest thousand)

Tui mở `NTUSER.DAT` bằng **Registry Explorer > UserAssist**, coi `Focus Time` của `WebBrowserPassView.exe`. Lấy `8s × 1000` ra `8000 ms`. Đây chỉ là thời gian cửa sổ được focus.

![UserAssist ghi nhận 8 giây focus của WebBrowserPassView](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-11-thoi-gian-chay-browserpassview.png){: width="1000" }

**Answer:** `8000 milliseconds`

## 12. The attacker executed a OS Credential dumping tool on the system. When was the tool executed?

Tui lọc `mimikatz` trong bảng `$J` bằng **Timeline Explorer**, lấy `Update Timestamp` của file Prefetch `MIMIKATZ.EXE-A6294E76.pf` làm mốc ước tính.

![Hai mốc cập nhật của file thực thi và file Prefetch trong USN Journal](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-12-thoi-diem-chay-mimikatz.png){: width="1000" }

**Answer:** `2025-08-20 10:07:08`

## 13. The attacker exfiltrated multiple sensitive files. When did the exfiltration start? (UTC)

Tui tìm dòng `Send file` đầu tiên của đợt gửi từ `flyover` trong log TeamViewer. Giờ log là `11:12:07`, trừ một tiếng ra `10:12:07` UTC.

![Năm dòng Send file từ thư mục flyover trong log TeamViewer](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-13-cau-14-bat-dau-exfiltration.png){: width="1000" }

**Answer:** `2025-08-20 10:12:07 UTC`

## 14. Before exfiltration, several files were moved to the staged folder. When was the Heisen-9 facility backup database moved to the staged folder for exfiltration?

Tui tìm `Heisen-9 remote snapshot.kdbx` trong `$J` bằng **Timeline Explorer**, rồi coi timestamp của dòng `FileCreate`.

![Các bản ghi của Heisen-9 remote snapshot.kdbx lúc 10:11:09](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-14-thoi-diem-chuyen-tep.png){: width="1000" }

![Chuỗi thao tác tạo và ghi dữ liệu trong USN Journal](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-14-ban-ghi-tep-heisen-9.png){: width="1000" }

**Answer:** `2025-08-20 10:11:09`

## 15. When did the attacker access and read a txt file, which was probably the output of one of the tools they brought, due to the naming convention of the file?

Tui tìm `dump.txt` trong Jump Lists (`AutomaticDestinations`) rồi coi cột `Target Accessed` bằng **Timeline Explorer**.

![Jump Lists ghi nhận truy cập dump.txt trong thư mục safe](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-15-thoi-diem-doc-dump-txt.png){: width="1000" }

**Answer:** `2025-08-20 10:08:06`

## 16. The attacker created a persistence mechanism on the workstation. When was the persistence setup?

Tui mở hive `SOFTWARE` bằng **Registry Explorer**, thấy `JM.exe` trong `Userinit` nên coi `Last write timestamp` của key `Winlogon`.

![Giá trị Userinit có thêm JM.exe](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-16-gia-tri-winlogon.png){: width="1000" }

![Thời điểm Last Write của khóa Winlogon](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-16-khoa-registry-winlogon.png){: width="1000" }

**Answer:** `2025-08-20 10:13:57`

## 17. What is the MITRE ID of the persistence subtechnique?

Tui tra `Winlogon` với `Userinit` trên **MITRE ATT&CK**, thấy khớp mục **Winlogon Helper DLL**.

![Mục Winlogon Helper DLL trong MITRE ATT&CK](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-17-mitre-t1547-004.png){: width="1000" }

**Answer:** `T1547.004`

## 18. When did the malicious RMM session end?

Tui quay lại [ảnh câu 7](#phien-remote) rồi lấy giờ kết thúc ở dòng `James Moriarty`.

**Answer:** `2025-08-20 10:14:27`

## 19. The attacker found a password from exfiltrated files, allowing him to move laterally further into CogWork-1 infrastructure. What are the credentials for Heisen-9-WS-6?

Tui coi nhóm `Windows` trong **KeePassXC**, tìm đúng dòng `Heisen-9-WS-6` ở cột `Title`.

![Kết quả kiểm tra bản sao database KeePass trong bài lab](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-19-mat-khau-mo-co-so-du-lieu.png){: width="1000" }

![Ba máy trạm trong nhóm Windows của database Heisen-9](/assets/img/posts/Holmes-2025/Holmes-2025-2/cau-19-thong-tin-dang-nhap-heisen-9-ws-6.png){: width="1000" }

**Answer:** `Werni:Quantum1!`
