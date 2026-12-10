package com.arogya.rural.service;
import com.arogya.rural.entity.*;
import com.arogya.rural.repository.*;
import com.arogya.rural.security.UserPrincipal;
import com.arogya.rural.enums.Role;
import com.arogya.rural.exception.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.security.access.AccessDeniedException;
import java.nio.file.*;
import java.io.IOException;
import java.util.*;

@Service @RequiredArgsConstructor
public class VerificationDocumentService {
    private final DoctorVerificationDocumentRepository documents;
    private final VerificationService verification;
    @Value("${app.verification.directory:uploads/doctor-verification}") private String directory;
    private Path safePath(String name) {
        Path root=Path.of(directory).toAbsolutePath().normalize(); Path file=root.resolve(name).normalize();
        if(!file.getParent().equals(root) || !name.matches("[a-f0-9-]+\\.(pdf|jpg|png)")) throw new BadRequestException("Invalid stored document path");
        return file;
    }
    @Transactional
    public DoctorVerificationDocument upload(UserPrincipal user,String type,MultipartFile file) throws IOException {
        Doctor d=verification.lock(verification.own(user).getId()); verification.editable(d);
        if(!Set.of("registration","qualification","other").contains(type)) throw new BadRequestException("Invalid document type");
        if(file.isEmpty() || file.getSize()>5*1024*1024) throw new BadRequestException("Upload a PDF, JPG or PNG up to 5 MB");
        byte[] data=file.getBytes(); String mime; String ext;
        if(data.length>=5 && new String(data,0,5,java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-")) { mime="application/pdf"; ext="pdf"; }
        else if(data.length>=8 && Arrays.equals(Arrays.copyOf(data,8),new byte[]{(byte)137,80,78,71,13,10,26,10})) { mime="image/png"; ext="png"; }
        else if(data.length>=3 && data[0]==(byte)255 && data[1]==(byte)216 && data[2]==(byte)255) { mime="image/jpeg"; ext="jpg"; }
        else throw new BadRequestException("File content must be PDF, JPG or PNG");
        String original=Objects.toString(file.getOriginalFilename(),"document").replaceAll("[\\\\/\r\n]","_");
        if(original.length()>200) original=original.substring(original.length()-200);
        String lower=original.toLowerCase(Locale.ROOT);
        if(!mime.equals(file.getContentType()) || !(lower.endsWith("."+ext) || (ext.equals("jpg") && lower.endsWith(".jpeg")))) throw new BadRequestException("Filename, type and file content must match");
        DoctorVerificationDocument doc=new DoctorVerificationDocument(); doc.setDoctor(d); doc.setDocumentType(type); doc.setStoredFileName(UUID.randomUUID()+"."+ext); doc.setOriginalFileName(original); doc.setMimeType(mime); doc.setFileSize(data.length);
        Path path=safePath(doc.getStoredFileName()); Files.createDirectories(path.getParent()); Files.write(path,data,StandardOpenOption.CREATE_NEW);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            public void afterCompletion(int status) { if(status!=STATUS_COMMITTED) try { Files.deleteIfExists(path); } catch(IOException ignored) {} }
        });
        d.setVerificationSubmittedAt(null); return documents.save(doc);
    }
    @Transactional(readOnly=true)
    public DoctorVerificationDocument authorized(UserPrincipal user,Long id) {
        DoctorVerificationDocument doc=documents.findById(id).orElseThrow(() -> new ResourceNotFoundException("Document not found"));
        if(user.getRole()!=Role.ADMIN && !doc.getDoctor().getUser().getId().equals(user.getId())) throw new AccessDeniedException("Document access denied");
        return doc;
    }
    public byte[] read(DoctorVerificationDocument doc) throws IOException { try { return Files.readAllBytes(safePath(doc.getStoredFileName())); }
        catch (NoSuchFileException e) { throw new ResourceNotFoundException("The stored document is unavailable. The doctor must upload it again or an administrator must restore it from backup."); } }
    @Transactional
    public void delete(UserPrincipal user,Long id) {
        Doctor d=verification.lock(verification.own(user).getId()); verification.editable(d);
        DoctorVerificationDocument doc=authorized(user,id);
        Path path=safePath(doc.getStoredFileName()); documents.delete(doc); d.setVerificationSubmittedAt(null);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            public void afterCommit() { try { Files.deleteIfExists(path); } catch(IOException ignored) {} }
        });
    }
}
